# MEPipe 前置知识（二）：分布式训练与并行策略

在上一篇笔记中，我们从单张 GPU 的训练过程出发，分析了前向传播、反向传播、梯度累积以及激活值的生命周期，并建立了由静态显存、临时显存和激活显存组成的显存模型。

当模型规模超过单张 GPU 的承载能力时，需要将计算任务和训练状态分配到多张 GPU 上。任务的划分方式决定了每张 GPU 保存哪些数据、负责哪些计算，以及需要与其他 GPU 交换哪些中间结果。由此产生的通信开销和计算依赖，又会影响整个训练系统的执行效率。

## 一、分布式训练的任务划分

### 1. 训练任务的不同维度

假设当前有一个包含 8 个 Transformer Layer 的模型，一个 Global Batch 包含 8 个训练样本，每个样本由 4096 个 Token 组成，同时拥有 4 张 GPU。

对于一个输入 Batch，经过 Embedding 后的隐藏状态可以表示为：
$$
X\in\mathbb R^{B\times S\times H},
$$
其中 $B$ 是样本数量，$S$ 是序列长度，$H$ 是每个 Token 的隐藏特征维度。模型则由一系列依次执行的网络层组成，每一层内部包含 Attention、MLP 等计算模块及其参数矩阵。

从这个结构出发，训练任务存在多个可以划分的维度。

| 维度 | 划分对象 | 对应并行策略 |
|---|---|---|
| 样本维度 | 不同训练样本 | Data Parallelism（DP） |
| 模型深度维度 | 不同网络层 | Pipeline Parallelism（PP） |
| 层内特征维度 | 参数矩阵及其相关计算 | Tensor Parallelism（TP） |
| 序列维度 | 同一样本中的不同 Token | Context Parallelism（CP）、Sequence Pipeline Parallelism（SPP） |

此外，还可以在已有的并行策略之上，对模型参数、梯度和优化器状态等训练状态进行分片，例如 ZeRO。

### 2. 任务划分与计算依赖

在单张 GPU 上，所有数据均位于本地显存中。将计算分配给多个 GPU 后，每张 GPU 只能直接使用自己持有的数据。如果当前任务需要其他 GPU 的计算结果，就必须通过互连系统获取相关数据。

因此，设计并行策略的关键在于分析计算图中哪些部分可以独立执行，哪些部分必须交换结果。

不同训练样本通常相互独立，可以分别计算梯度，再进行聚合；不同网络层具有前向和反向的数据依赖；单个矩阵乘法可以根据分块矩阵的数学性质拆分；同一样本内部的 Token 则通过 Attention 形成上下文依赖。

```mermaid
flowchart TD
    A[完整训练任务] --> B[划分不同样本]
    A --> C[划分模型层]
    A --> D[划分层内矩阵]
    A --> E[划分 Token 序列]
    B --> F[DP：同步参数梯度]
    C --> G[PP：传递阶段激活值与梯度]
    D --> H[TP：聚合局部计算结果]
    E --> I[CP / SPP：处理上下文依赖]
```

接下来我们分别从这些计算依赖出发推导不同并行策略的运行方式。

## 二、数据并行（DP）

### 1. 样本独立性与梯度聚合

回顾上一篇笔记中的梯度累积机制。设模型参数为 $W$，一个 Global Batch 包含 $N$ 个训练样本，第 $i$ 个样本对应的损失为 $\mathcal L_i(W)$。如果采用样本平均损失，则：

$$
\mathcal L(W)=\frac{1}{N}\sum_{i=1}^{N}\mathcal L_i(W).
$$

由求导的线性性质可得：

$$
\nabla_W\mathcal L(W)=\frac{1}{N}\sum_{i=1}^{N}\nabla_W\mathcal L_i(W).
$$

只要所有样本都使用同一轮训练的模型参数，就可以将这些样本的梯度分别计算出来，最后求和与平均。数据并行正是利用了这种独立性，将不同样本交给不同 GPU 并发处理。

假设使用 $d$ 张 GPU 进行数据并行，每张 GPU 获得大小相同的本地数据集合 $\mathcal D_r$，其中 $r$ 表示 GPU 在数据并行组中的编号。其本地平均梯度为：

$$
g_r=\frac{1}{|\mathcal D_r|}\sum_{i\in\mathcal D_r}\nabla_W\mathcal L_i(W).
$$

由于 $|\mathcal D_r|=N/d$，所以：

$$
\begin{aligned}
g&=\frac{1}{d}\sum_{r=0}^{d-1}g_r\\
&=\frac{1}{d}\sum_{r=0}^{d-1}\frac{d}{N}\sum_{i\in\mathcal D_r}\nabla_W\mathcal L_i(W)\\
&=\frac{1}{N}\sum_{i=1}^{N}\nabla_W\mathcal L_i(W).
\end{aligned}
$$

因此，在损失归一化正确、忽略浮点误差等因素的条件下，数据并行计算出的全局梯度与单张 GPU 处理同一 Global Batch 得到的梯度一致。若各 GPU 的有效样本数或有效 Token 数不同，则需要按实际损失定义进行加权，而不能直接平均各卡的局部均值。

### 2. 模型复制与训练过程

假设一个 Global Batch 中包含样本 A 至 H，使用四张 GPU 进行数据并行。

```mermaid
flowchart TD
    A[Global Batch：A B C D E F G H]
    A --> G0[GPU 0：完整模型，样本 A B]
    A --> G1[GPU 1：完整模型，样本 C D]
    A --> G2[GPU 2：完整模型，样本 E F]
    A --> G3[GPU 3：完整模型，样本 G H]
    G0 --> R[梯度聚合与同步]
    G1 --> R
    G2 --> R
    G3 --> R
    R --> U[各 GPU 更新自己的模型副本]
```

每张 GPU 初始化一份参数相同的完整模型，并独立完成本地训练数据的前向传播和反向传播。在计算过程中，不同 GPU 通常无需交换中间激活值。

设四张 GPU 得到的本地平均梯度分别为 $g_0,g_1,g_2,g_3$，则同步后的梯度为：

$$
g=\frac{g_0+g_1+g_2+g_3}{4}.
$$

每张 GPU 使用该梯度执行相同的参数更新操作。例如采用梯度下降时：

$$
W_r^{(t+1)}=W_r^{(t)}-\eta g.
$$

因为各 GPU 的初始参数、优化器状态与更新规则一致，更新之后仍然保持一致的模型副本，下一轮便可以继续分别处理不同数据。

### 3. AllReduce 集合通信

AllReduce 用于对一组设备持有的数据进行聚合，并让组内所有设备获得完整的聚合结果。在数据并行中，最常见的聚合操作是求和。

例如四张 GPU 分别持有以下梯度向量：

```text
GPU 0: [1, 2, 3, 4]
GPU 1: [2, 3, 4, 5]
GPU 2: [3, 4, 5, 6]
GPU 3: [4, 5, 6, 7]
```

执行 AllReduce(SUM) 后，每张 GPU 都获得：

```text
[10, 14, 18, 22]
```

再除以数据并行规模 $d=4$，得到平均梯度：

```text
[2.5, 3.5, 4.5, 5.5]
```

AllReduce 描述的是通信操作的输入与输出语义，具体的数据传输路径可以采用 Ring、Tree 等不同算法，不需要某一张中心 GPU 保存所有设备的原始数据。

为了理解后续 ZeRO，再引入两个相关的集合通信操作。

| 操作 | 输入 | 输出 |
|---|---|---|
| AllReduce | 各 GPU 持有同形状的局部数据 | 每张 GPU 获得完整聚合结果 |
| ReduceScatter | 各 GPU 持有同形状的局部数据 | 聚合后按分片分配，每张 GPU 获得其中一片 |
| AllGather | 各 GPU 持有不同的数据分片 | 每张 GPU 获得拼接后的完整数据 |

从结果语义上，可以将求和形式的 AllReduce 理解为 ReduceScatter 后接 AllGather。前一步完成聚合与结果分片，后一步将这些分片重新收集到所有 GPU 上。后续 ZeRO 会利用这种分解，避免某些数据必须完整保存在每张 GPU 上。

### 4. 数据并行的执行流程

以下伪代码描述每张 GPU 在同步数据并行中的行为。假设本地数据均匀划分为 $n$ 个等大小的 Micro-batch，损失函数返回 Micro-batch 内的平均损失。

```python
model = initialize_identical_model()
optimizer = initialize_optimizer(model)

for global_batch in dataset:
    local_batch = partition_by_dp_rank(global_batch, rank, d)
    micro_batches = split(local_batch, n)
    optimizer.zero_grad()

    for mb in micro_batches:
        output = model.forward(mb.inputs)
        loss = mean_loss(output, mb.targets) / n
        loss.backward()  # 累积本地平均梯度

    for parameter in model.parameters():
        parameter.grad = all_reduce_sum(parameter.grad, dp_group) / d

    optimizer.step()
```

在本轮所有 Micro-batch 完成计算之前，模型参数保持不变；反向传播的结果累积到本地参数梯度缓冲区；通信完成后，优化器才根据全局梯度更新模型。

真实训练框架往往会将梯度划分为若干通信桶（Bucket），在相应梯度计算完成后就开始通信，从而将通信与后续反向传播重叠。这里将同步集中在最后，便于理解其数学语义。

### 5. 数据并行的资源开销

设模型包含 $P$ 个参数。沿用上一篇笔记的简化显存假设：模型参数与参数梯度采用 FP16，每个参数各占 2 Byte；Adam 的两个矩状态采用 FP32，共占 8 Byte。不计额外 FP32 主权重及其他缓冲区。

在数据并行规模为 $d$ 的情况下，每张 GPU 处理约 $1/d$ 的训练数据，因此本地计算量约为总计算量的 $1/d$。但是每张 GPU 仍然保存完整的参数、梯度与优化器状态：

$$
M_{\text{static,DP}}=2P+2P+8P=12P.
$$

以 7B 模型为例，使用十进制 GB 计算：

| GPU 数量 | 单卡静态显存 | 集群静态显存总量 |
|---:|---:|---:|
| 1 | 84 GB | 84 GB |
| 2 | 84 GB | 168 GB |
| 4 | 84 GB | 336 GB |
| 8 | 84 GB | 672 GB |

数据并行可以分担样本计算，但不会减少单卡保存的完整训练状态。如果模型无法放入单张 GPU，普通 DP 无法解决这一问题。

与此同时，各 GPU 中的模型参数、同步后的梯度及优化器状态存在大量重复。这种重复存储正是 ZeRO 的优化对象。

## 三、训练状态分片（ZeRO）

### 1. 数据并行中的冗余状态

普通 DP 中，每张 GPU 都会独立使用 Adam 更新全部模型参数。因此，同一个参数对应的一阶矩、二阶矩以及更新后的参数，在各 GPU 上具有相同的数学语义。

既然这些状态最终需要保持一致，就可以将参数更新任务划分给不同 GPU。每张 GPU 只负责一部分参数的优化器状态及更新操作，随后通过通信恢复下一轮计算所需要的模型状态。

ZeRO（Zero Redundancy Optimizer）利用这一思想，逐步对优化器状态、梯度和参数进行分片。

### 2. ZeRO-1：优化器状态分片

假设模型有 8 个参数：

$$
W=[w_0,w_1,\ldots,w_7],
$$

使用四张 GPU 进行数据并行。每张 GPU 仍然持有完整模型参数，但优化器状态按照参数位置划分。

| GPU | 模型参数 | 本地优化器状态 |
|---|---|---|
| GPU 0 | $w_0\sim w_7$ | $w_0,w_1$ 对应的状态 |
| GPU 1 | $w_0\sim w_7$ | $w_2,w_3$ 对应的状态 |
| GPU 2 | $w_0\sim w_7$ | $w_4,w_5$ 对应的状态 |
| GPU 3 | $w_0\sim w_7$ | $w_6,w_7$ 对应的状态 |

在前向传播与反向传播期间，各 GPU 使用完整的本地参数处理不同样本。当本轮梯度聚合完成后，每张 GPU 使用自己持有的 Adam 状态更新对应参数分片。随后执行 AllGather，将更新后的参数分片重新拼接，使所有 GPU 获得完整的新模型参数。

```mermaid
flowchart TD
    A[各 GPU 执行本地前向与反向] --> B[聚合全局梯度]
    B --> U0[GPU 0 更新参数片 0]
    B --> U1[GPU 1 更新参数片 1]
    B --> U2[GPU 2 更新参数片 2]
    B --> U3[GPU 3 更新参数片 3]
    U0 --> G[AllGather 更新后的参数]
    U1 --> G
    U2 --> G
    U3 --> G
    G --> D[各 GPU 获得完整模型，进入下一轮]
```

设数据并行规模为 $d$。在前面的简化模型下，优化器状态占用由 $8P$ 变为 $8P/d$，参数和梯度仍然完整保存，因此：

$$
\boxed{M_{\text{ZeRO-1}}=4P+\frac{8P}{d}}.
$$

ZeRO-1 的通信可以采用完整梯度聚合后更新本地分片，也可以通过 ReduceScatter 直接将聚合梯度送到对应的参数更新者，再通过 AllGather 同步更新后的参数。梯度缓冲区是否长期分片则取决于具体实现。论文的静态显存分析将参数和梯度按未沿 DP 维度分片处理。

### 3. ZeRO-2：梯度分片

在 ZeRO-1 中，GPU 0 只负责更新 $w_0,w_1$。从参数更新的需求出发，它只需要获得这两个参数对应的全局梯度，无需长期保存其他参数的梯度。

设第 $r$ 张 GPU 在本地计算出的梯度向量为：

$$
g_r=[g_{r,0},g_{r,1},\ldots,g_{r,7}].
$$

对各 GPU 的梯度进行聚合：

$$
g_j=\frac{1}{d}\sum_{r=0}^{d-1}g_{r,j}.
$$

如果采用 ReduceScatter，就可以直接得到分布式的聚合结果：

```text
GPU 0: [g₀, g₁]
GPU 1: [g₂, g₃]
GPU 2: [g₄, g₅]
GPU 3: [g₆, g₇]
```

上面的平均操作可以通过求和形式的 ReduceScatter 后再除以 $d$ 实现。随着反向传播产生梯度，训练框架可以逐步执行梯度聚合，将结果保存在负责对应参数分片的 GPU 上，并释放不再需要的临时梯度。

由于参数仍然完整复制，而梯度和优化器状态均被分片，所以理论长期存储需求为：

$$
\boxed{M_{\text{ZeRO-2}}=2P+\frac{10P}{d}}.
$$

实际反向传播仍需要临时生成本地梯度，并为通信保留缓冲区。上述公式不能直接等同于实际峰值显存。

### 4. ZeRO-3：参数分片

如果模型参数本身已经无法放入单张 GPU，那么只分片优化器状态与梯度仍然不够。ZeRO-3 进一步将模型参数也分散到不同 GPU 上。

由于各 GPU 仍然独立处理自己的样本，在计算某一层时通常需要完整的当前层参数。因此，在执行该层前向或反向计算之前，需要通过 AllGather 临时收集相关参数，计算完成后根据参数保留策略释放临时副本。

```mermaid
flowchart TD
    A[各 GPU 持有不同参数分片] --> B[即将执行某层计算]
    B --> C[AllGather 当前层参数]
    C --> D[执行当前层前向或反向]
    D --> E[按策略释放临时参数副本]
    E --> F[继续后续计算]
```

这与 TP 存在重要区别：ZeRO-3 对参数的长期存储进行分片，计算时仍可能临时恢复完整参数；TP 则利用矩阵划分让各 GPU 直接计算不同的矩阵分片。

ZeRO-3 的理论长期训练状态显存为：

$$
\boxed{M_{\text{ZeRO-3}}=\frac{12P}{d}}.
$$

代价是参数聚合可能在前向传播和反向传播的多个位置反复发生，且需要额外的临时显存。

### 5. ZeRO 各阶段的显存比较

| 策略 | 参数分片 | 梯度分片 | 优化器状态分片 | 简化静态显存 |
|---|:---:|:---:|:---:|---|
| DP | 否 | 否 | 否 | $12P$ |
| ZeRO-1 | 否 | 否 | 是 | $4P+8P/d$ |
| ZeRO-2 | 否 | 是 | 是 | $2P+10P/d$ |
| ZeRO-3 | 是 | 是 | 是 | $12P/d$ |

以 7B 模型和四张 GPU 为例：

| 策略 | 单卡参数 | 单卡梯度 | 单卡优化器状态 | 静态显存合计 |
|---|---:|---:|---:|---:|
| DP | 14 GB | 14 GB | 56 GB | 84 GB |
| ZeRO-1 | 14 GB | 14 GB | 14 GB | 42 GB |
| ZeRO-2 | 14 GB | 3.5 GB | 14 GB | 31.5 GB |
| ZeRO-3 | 3.5 GB | 3.5 GB | 14 GB | 21 GB |

这些数值只用于比较训练状态的分片程度。混合精度训练中的 FP32 主权重、梯度缓冲区、通信空间以及激活值均可能使实际显存需求更高。

### 6. MEPipe 对 ZeRO 的选择

论文第 2.2 节指出，ZeRO-2 和 ZeRO-3 与流水线并行结合时，可能在多个 Micro-batch 的前向与反向过程中引入较大的通信开销。实际通信次数与实现中的参数保留、梯度累积和通信调度有关。

MEPipe 的理论显存模型主要采用优化器状态沿数据并行维度分片的思路，同时利用流水线并行分配模型参数。这样既能减少静态显存占用，又可以避免为了更进一步的状态分片而在流水线计算中引入频繁通信。

然而，ZeRO 主要处理训练状态的存储，并不直接缩短激活值的生命周期。对于论文关注的流水线中间结果积累问题，仍需通过任务划分和调度解决。

## 四、张量并行（TP）

### 1. 层内矩阵计算的划分

DP 通过划分不同训练样本分担计算任务，ZeRO 则通过分片减少训练状态的重复存储。现在进一步考虑单个网络层内部的计算：如果某一层的矩阵很大，能否让多张 GPU 共同完成这个矩阵乘法？

考虑 Transformer 中常见的线性变换：

$$
Y=XW,
\qquad X\in\mathbb R^{N\times H},\quad W\in\mathbb R^{H\times D}.
$$

其中 $N$ 表示当前任务包含的 Token 数量，$H$ 和 $D$ 分别为输入与输出特征维度。结果 $Y\in\mathbb R^{N\times D}$。

根据分块矩阵乘法的性质，可以沿参数矩阵的输出特征维度或输入特征维度进行划分，分别形成列并行和行并行。这里沿用数学记号 $Y=XW$；某些框架存储权重时使用转置后的布局，但计算含义相同。

### 2. 列并行（Column Parallelism）

将 $W$ 沿列方向划分为两个子矩阵：

$$
W=[W_0\quad W_1],\qquad W_0,W_1\in\mathbb R^{H\times D/2}.
$$

则：

$$
\begin{aligned}
Y&=X[W_0\quad W_1]\\
&=[XW_0\quad XW_1]\\
&=[Y_0\quad Y_1].
\end{aligned}
$$

两张 GPU 分别保存 $W_0,W_1$，读取相同的输入 $X$，各自计算一部分输出特征。此时每张 GPU 产生的局部输出已经是完整输出的一个分片，不需要对局部结果求和。如果后续计算需要完整输出，则可以通过 AllGather 拼接结果。

```mermaid
flowchart TD
    X[完整输入 X] --> G0[GPU 0：Y0 = XW0]
    X --> G1[GPU 1：Y1 = XW1]
    G0 --> C[按特征维度拼接]
    G1 --> C
    C --> Y[完整输出 Y]
```

例如：

$$
X=\begin{bmatrix}1&2\end{bmatrix},\qquad
W=\begin{bmatrix}1&2&3&4\\5&6&7&8\end{bmatrix}.
$$

将权重划分为：

$$
W_0=\begin{bmatrix}1&2\\5&6\end{bmatrix},\qquad
W_1=\begin{bmatrix}3&4\\7&8\end{bmatrix}.
$$

两张 GPU 分别计算：

$$
Y_0=[11\quad14],\qquad Y_1=[17\quad20].
$$

拼接得到 $Y=[11\quad14\quad17\quad20]$，与完整矩阵乘法的结果一致。

### 3. 行并行（Row Parallelism）

如果沿 $W$ 的行方向划分，则每个权重分片只与输入的部分特征进行乘法。因此，需要同时划分输入 $X$：

$$
X=[X_0\quad X_1],\qquad
W=\begin{bmatrix}W_0\\W_1\end{bmatrix}.
$$

利用分块矩阵乘法：

$$
\begin{aligned}
Y&=[X_0\quad X_1]\begin{bmatrix}W_0\\W_1\end{bmatrix}\\
&=X_0W_0+X_1W_1\\
&=Y_0+Y_1.
\end{aligned}
$$

此时，各 GPU 的局部输出形状与最终结果相同，但只包含部分输入特征对结果的贡献，因此需要通过求和操作合并局部输出。如果各 GPU 都需要完整结果，可以执行 AllReduce。

```mermaid
flowchart TD
    X[完整输入 X] --> S[沿输入特征维度划分]
    S --> G0[GPU 0：Y0 = X0W0]
    S --> G1[GPU 1：Y1 = X1W1]
    G0 --> R[AllReduce 求和]
    G1 --> R
    R --> Y[完整输出 Y]
```

沿用前面的数值示例，划分为：

$$
X_0=[1],\quad X_1=[2],\qquad
W_0=[1\quad2\quad3\quad4],\quad W_1=[5\quad6\quad7\quad8].
$$

两张 GPU 的结果分别为：

$$
Y_0=[1\quad2\quad3\quad4],\qquad
Y_1=[10\quad12\quad14\quad16].
$$

相加仍然得到 $Y=[11\quad14\quad17\quad20]$。

| 对比项 | 列并行 | 行并行 |
|---|---|---|
| 权重划分 | 输出特征维度 | 输入特征维度 |
| 输入 | 典型实现中各卡持有完整输入 | 各卡持有对应输入分片 |
| 局部输出 | 完整输出的一部分 | 对完整输出的部分贡献 |
| 合并方式 | 拼接 | 求和 |
| 典型前向通信 | 需要完整输出时 AllGather | 需要完整输出时 AllReduce |

### 4. 连续线性层中的通信优化

如果每一次矩阵乘法之后都需要收集完整结果，GPU 之间就会频繁通信。Megatron-LM 的一个基本思想是利用相邻矩阵乘法之间的结构，使前一个算子的分片输出直接成为后一个算子的分片输入。

考虑简化的 Transformer MLP：

$$
Z=\sigma(XW_1),\qquad Y=ZW_2,
$$

其中 $W_1\in\mathbb R^{H\times4H}$，$W_2\in\mathbb R^{4H\times H}$，$\sigma$ 为逐元素激活函数。这里使用普通两层 MLP 作为教学示例，Llama 的门控 MLP 结构有所不同。

首先将 $W_1$ 沿列划分：

$$
W_1=[W_{1,0}\quad W_{1,1}].
$$

两张 GPU 分别得到：

$$
Z_0=\sigma(XW_{1,0}),\qquad Z_1=\sigma(XW_{1,1}).
$$

由于 $\sigma$ 逐元素执行，完整中间结果为 $Z=[Z_0\quad Z_1]$，不需要先拼接才能执行激活函数。

再将 $W_2$ 沿行划分：

$$
W_2=\begin{bmatrix}W_{2,0}\\W_{2,1}\end{bmatrix}.
$$

因此：

$$
Y=Z_0W_{2,0}+Z_1W_{2,1}.
$$

每张 GPU 可以直接读取本地保存的 $Z_i$，执行第二个矩阵乘法，并在最后对局部结果求和。这样就省去了两个线性层之间收集完整中间结果的通信。

```mermaid
flowchart TD
    X[输入 X]
    subgraph G0[GPU 0]
        A0[列并行：计算 Z0] --> B0[行并行：计算 Z0W2,0]
    end
    subgraph G1[GPU 1]
        A1[列并行：计算 Z1] --> B1[行并行：计算 Z1W2,1]
    end
    X --> A0
    X --> A1
    B0 --> R[AllReduce]
    B1 --> R
    R --> Y[完整输出 Y]
```

### 5. 反向传播中的跨 GPU 梯度依赖

以前面的列并行为例，前向传播为 $Y_i=XW_i$。反向传播时，每张 GPU 分别接收对应的输出梯度 $G_{Y_i}$，可以独立计算自己负责的参数梯度：

$$
G_{W_i}=X^TG_{Y_i}.
$$

但是，两个输出分片都依赖相同的输入 $X$。根据链式法则，完整的输入梯度应累积两个计算分支的贡献：

$$
G_X=G_{Y_0}W_0^T+G_{Y_1}W_1^T.
$$

每张 GPU 只能直接计算其中一项，因此在前一层需要完整输入梯度时，还需要进行跨卡聚合。

对于行并行，前向输出是各卡局部贡献之和，若给定完整输出梯度 $G_Y$，每张 GPU 可以计算本地的 $G_{W_i}=X_i^TG_Y$ 和 $G_{X_i}=G_YW_i^T$，得到输入梯度的对应分片。具体是否还需要通信，取决于相邻算子的输入输出布局。

### 6. TP 的资源开销与适用条件

设张量并行规模为 $q$。对于能够均匀分片的参数矩阵，每张 GPU 只需保存约 $1/q$ 的参数及对应训练状态，局部矩阵计算量也相应减少。部分中间激活值可以分片，但并不是所有激活值和小型参数都一定均匀分片。

其主要代价是通信发生在模型内部。一个包含几十层 Transformer 的模型，每次 Micro-batch 的前向和反向传播都可能在各层内部产生集合通信。

为建立通信成本的直觉，可以使用简化模型：

$$
T_{\text{comm}}\approx N_{\text{comm}}\alpha+\frac{V_{\text{comm}}}{B_{\text{eff}}},
$$

其中 $N_{\text{comm}}$ 是通信次数，$\alpha$ 是单次通信的启动延迟，$V_{\text{comm}}$ 是有效传输量，$B_{\text{eff}}$ 是有效带宽。该式仅描述近似的串行通信成本，实际耗时还受拓扑、集合通信算法及计算通信重叠影响。

高速 GPU 互连能够缓解这些代价，但论文中的 RTX 4090 集群主要依赖 PCIe 等互连，频繁的层内通信可能造成计算等待。因此，论文第 7.1 节的主要实验排除了 TP，选择通信主要发生在模型阶段边界的 PP 作为基础。

## 五、流水线并行（PP）

### 1. 模型深度划分

神经网络本身具有天然的层级结构。既然后一层只需要前一层传来的输出，那么可以让不同 GPU 分别负责模型中连续的一组网络层。

假设一个模型包含 8 层，使用 4 张 GPU：

```mermaid
flowchart LR
    X[输入] --> G0[GPU 0：Layer 0-1]
    G0 --> G1[GPU 1：Layer 2-3]
    G1 --> G2[GPU 2：Layer 4-5]
    G2 --> G3[GPU 3：Layer 6-7]
    G3 --> L[Loss]
```

每张 GPU 负责的连续子模型称为 Pipeline Stage（流水线阶段）。论文使用 $p$ 表示阶段数量，在这一普通 PP 配置中有 $p=4$。每个阶段保存本地模型参数、梯度和优化器状态。

### 2. 前向与反向的数据传递

将四个阶段的计算分别记为 $F_0,F_1,F_2,F_3$，对应参数为 $W_0,W_1,W_2,W_3$。一次前向传播为：

$$
\begin{aligned}
H_0&=F_0(X;W_0),\\
H_1&=F_1(H_0;W_1),\\
H_2&=F_2(H_1;W_2),\\
H_3&=F_3(H_2;W_3),\\
\mathcal L&=\operatorname{Loss}(H_3,Y).
\end{aligned}
$$

每个阶段收到输入后，使用本地模型参数计算，再将输出激活值传给下一阶段。训练目标等必要数据也需要在相应阶段可用，这里重点关注阶段之间的模型计算。

反向传播从最后一个阶段开始。GPU 3 计算本地参数梯度以及输入梯度 $G_{H_2}=\partial\mathcal L/\partial H_2$，再将后者发送给 GPU 2。GPU 2 根据本地保存的激活值、参数以及收到的梯度，计算本地权重梯度 $G_{W_2}$ 和输入梯度 $G_{H_1}$，继续将输入梯度向前传递。

```mermaid
flowchart LR
    G0[GPU 0] -->|H0| G1[GPU 1]
    G1 -->|H1| G2[GPU 2]
    G2 -->|H2| G3[GPU 3]
    G3 -. G_H2 .-> G2
    G2 -. G_H1 .-> G1
    G1 -. G_H0 .-> G0
```

由此可见，普通 PP 的通信主要发生在相邻阶段的边界处：前向传播发送阶段输出激活值，反向传播发送对应的激活梯度。不同阶段负责不同参数，因此这些阶段之间不需要聚合彼此的参数梯度。如果同时使用 DP，则负责相同阶段的不同数据并行副本仍然需要同步参数梯度。

### 3. PP 对显存的影响

设模型包含 $P$ 个参数，均匀划分到 $p$ 个阶段，每张 GPU 持有的参数量为 $P/p$。采用前面的简化训练状态模型：

$$
\begin{aligned}
M_{\text{static,PP}}&=\frac{2P}{p}+\frac{2P}{p}+\frac{8P}{p}\\
&=\frac{12P}{p}.
\end{aligned}
$$

例如 7B 模型采用四阶段 PP：

| 数据 | 完整模型 | 单个阶段 |
|---|---:|---:|
| 参数 | 14 GB | 3.5 GB |
| 梯度 | 14 GB | 3.5 GB |
| 优化器状态 | 56 GB | 14 GB |
| 静态显存合计 | 84 GB | 21 GB |

每个阶段只保存本地网络层的激活值，因此单个样本对应的激活数据也被分散到不同 GPU。不过，峰值激活显存还取决于一张 GPU 同时保存多少个尚未完成反向传播的 Micro-batch。论文 Table 2 将普通 PP 的 Activation Partition 标为否，可以结合这一点理解：仅沿层划分模型，并不能保证实际流水线调度中的峰值激活显存随 PP 规模同比例下降。

### 4. 流水线气泡（Pipeline Bubble）

假设只有一个训练样本，每个阶段的前向传播与反向传播均耗费一个时间单位，并忽略通信时间。整个训练过程的时序如下：

| GPU / 时间 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| GPU 0 | F | — | — | — | — | — | — | B |
| GPU 1 | — | F | — | — | — | — | B | — |
| GPU 2 | — | — | F | — | — | B | — | — |
| GPU 3 | — | — | — | F | B | — | — | — |

每一张 GPU 只进行两个时间单位的计算，却需要等待整个训练过程结束。由计算依赖产生的这些空闲时间就是流水线气泡。

在均匀计算时间的假设下，GPU 的平均流水线计算时间利用率为：

$$
U=\frac{2}{8}=25\%,\qquad R_{\text{bubble}}=1-U=75\%.
$$

这里的利用率表示流水线执行时间中有效任务所占比例，不等同于 MFU，也不等同于硬件监控工具报告的 GPU Utilization。

### 5. Micro-batch 与流水线并发

为了让多个阶段同时工作，可以将一个 Batch 划分成多个 Micro-batch。当 GPU 0 将第一个 Micro-batch 的计算结果交给 GPU 1 后，就可以开始处理第二个 Micro-batch。

假设有四个 Micro-batch，前向传播时序为：

| GPU / 时间 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| GPU 0 | F0 | F1 | F2 | F3 | — | — | — |
| GPU 1 | — | F0 | F1 | F2 | F3 | — | — |
| GPU 2 | — | — | F0 | F1 | F2 | F3 | — |
| GPU 3 | — | — | — | F0 | F1 | F2 | F3 |

表中 $F_i$ 表示第 $i$ 个 Micro-batch 在当前阶段的前向传播。在第 4 个时间单位，四张 GPU 同时计算不同 Micro-batch，提高了流水线的并行度。

但是，如果 GPU 0 连续执行四次前向传播，而尚未收到对应的反向梯度，就必须同时保留四份激活数据：

```text
F0 完成：保存 A0
F1 完成：保存 A0、A1
F2 完成：保存 A0、A1、A2
F3 完成：保存 A0、A1、A2、A3
```

设每份激活数据大小为 $a$，则上述时刻的激活显存为 $4a$。增加并发任务可以减少等待，但也可能使激活值的存活区间更多地重叠。

至此，模型的分配问题已经转化为一个调度问题：在模型划分保持不变的情况下，如何安排不同 Micro-batch 的前向和反向传播，使 GPU 既有足够多的任务可执行，又不需要同时保存过多中间结果？

这正是 GPipe、1F1B、VPP 以及 MEPipe 的 SVPP 要处理的核心矛盾。具体时序与气泡率推导将在下一篇笔记中展开。

## 六、上下文并行（CP）

### 1. 序列长度与激活显存

在大语言模型中，除了模型参数量之外，输入序列长度也会显著影响训练的计算与存储开销。例如，序列长度 $S=4096$、隐藏维度 $H=4096$ 时，单个样本的隐藏状态为 $X\in\mathbb R^{4096\times4096}$。随着 $S$ 增大，与 Token 数量有关的激活值会增多，Attention 需要处理的 Token 之间的关系也会增加。

上下文并行（Context Parallelism）沿着序列维度划分训练数据。例如将一个长度为 4096 的序列平均分配给四张 GPU：

```text
GPU 0: Token    0 ~ 1023
GPU 1: Token 1024 ~ 2047
GPU 2: Token 2048 ~ 3071
GPU 3: Token 3072 ~ 4095
```

每张 GPU 保存相同的模型参数，主要负责自己的 Token 分片。然而，这些分片来自同一个训练样本，其计算存在 Attention 依赖。为了理解 CP 的通信从何而来，需要先明确 Attention 的计算过程。

### 2. Self-Attention 的数学过程

设输入序列的隐藏状态为 $X\in\mathbb R^{S\times H}$。为了突出基本原理，这里考虑单个 Attention Head，并设 Query、Key 和 Value 的特征维度均为 $d_k$。

模型首先利用三个参数矩阵将输入映射为：

$$
Q=XW_Q,\qquad K=XW_K,\qquad V=XW_V,
$$

其中 $Q,K,V\in\mathbb R^{S\times d_k}$。每一行对应一个 Token 的 Query、Key 或 Value 向量。

随后，计算所有 Query 与 Key 的相似度：

$$
E=\frac{QK^T}{\sqrt{d_k}}\in\mathbb R^{S\times S}.
$$

元素 $E_{ij}$ 表示第 $i$ 个 Token 与第 $j$ 个 Token 的注意力得分。Query 与 Key 决定当前 Token 应当从其他位置获取多少信息，Value 提供被加权聚合的信息内容。

根据模型结构引入注意力掩码 $M$，并沿每一行执行 Softmax，将得分转换为归一化的权重：

$$
A_{ij}=\frac{\exp(E_{ij}+M_{ij})}{\sum_{k=0}^{S-1}\exp(E_{ik}+M_{ik})}.
$$

最后用注意力权重对 Value 加权求和：

$$
O=AV.
$$

完整的 Attention 计算为：

$$
\boxed{O=\operatorname{softmax}\left(\frac{QK^T}{\sqrt{d_k}}+M\right)V}.
$$

这一计算说明，虽然 Q、K、V 的线性投影可以对不同 Token 独立执行，但生成某个 Token 的 Attention 输出时，需要访问其可见范围内其他 Token 对应的 Key 和 Value。

### 3. Causal Attention 的计算依赖

MEPipe 面向 Llama 等采用因果注意力（Causal Attention）的 Decoder-only Transformer。因果掩码约束第 $i$ 个 Token 只能关注自身及之前的 Token，因此：

$$
M_{ij}=\begin{cases}
0,&j\leq i,\\
-\infty,&j>i.
\end{cases}
$$

经过 Softmax 后，未来 Token 对当前位置的注意力权重为零。

假设序列仅包含四个 Token：

| Query / Key | $K_0$ | $K_1$ | $K_2$ | $K_3$ |
|---|:---:|:---:|:---:|:---:|
| $Q_0$ | ✓ | — | — | — |
| $Q_1$ | ✓ | ✓ | — | — |
| $Q_2$ | ✓ | ✓ | ✓ | — |
| $Q_3$ | ✓ | ✓ | ✓ | ✓ |

令 $\alpha_{ij}$ 表示 Softmax 后的注意力权重，则：

$$
\begin{aligned}
O_0&=\alpha_{00}V_0,\\
O_1&=\alpha_{10}V_0+\alpha_{11}V_1,\\
O_2&=\alpha_{20}V_0+\alpha_{21}V_1+\alpha_{22}V_2,\\
O_3&=\sum_{j=0}^{3}\alpha_{3j}V_j.
\end{aligned}
$$

于是，靠后的 Token 在数学上具有更大的有效注意力范围。当实现能够跳过被掩码屏蔽的计算时，序列中靠后的等长分片通常需要更多 Attention 计算。这也是后续 SPP 中不同 Slice 计算量不均衡的来源之一。

### 4. CP 的前向传播与 KV 通信

将四个 Token 分配给两张 GPU：GPU 0 负责 $x_0,x_1$，GPU 1 负责 $x_2,x_3$。两张 GPU 保存相同的 Attention 参数，并分别对本地 Token 计算 Q、K 和 V。

```mermaid
flowchart TD
    X[输入序列] --> G0[GPU 0：Token 0、1]
    X --> G1[GPU 1：Token 2、3]
    G0 --> K0[本地 Q0、K0、V0]
    G1 --> K1[本地 Q1、K1、V1]
    K0 --> O0[GPU 0：计算前两个 Token 的输出]
    K1 --> O1[GPU 1：计算后两个 Token 的输出]
    K0 -->|传输前缀 K、V| O1
```

这里用上标 $(0),(1)$ 表示 GPU 对应的张量分片。GPU 0 的 Query 只需要使用 $K^{(0)},V^{(0)}$，而 GPU 1 的 Query 还需要使用 GPU 0 的 Key 和 Value。因此，GPU 1 无法仅依靠本地数据完成 Attention，必须获取相关的前缀上下文。

真实的 CP 可以采用 AllGather、Ring Attention 等方式组织数据传输，并可能使用非连续的 Token 分配方式平衡工作负载。以上连续划分示例只用于说明依赖关系的产生，不限定实际通信拓扑。

### 5. Softmax 的跨分片归一化

假设 GPU 1 需要处理两个 Key 分片：

$$
K=\begin{bmatrix}K^{(0)}\\K^{(1)}\end{bmatrix}.
$$

它可以分别计算两块注意力得分：

$$
E_0=\frac{Q^{(1)}(K^{(0)})^T}{\sqrt{d_k}},\qquad
E_1=\frac{Q^{(1)}(K^{(1)})^T}{\sqrt{d_k}}.
$$

但是，不能分别进行 Softmax 后直接相加，即一般情况下：

$$
\operatorname{softmax}([E_0\ E_1])\begin{bmatrix}V^{(0)}\\V^{(1)}\end{bmatrix}
\neq
\operatorname{softmax}(E_0)V^{(0)}+\operatorname{softmax}(E_1)V^{(1)}.
$$

为简化表达，这里省略了掩码；实际计算仍需排除不可见位置。

原因在于 Softmax 的分母必须包含整个有效上下文的得分。考虑只有两个可见 Key 的单个 Query，假设两项得分均为 0，对应 Value 分别为 2 和 4。正确归一化得到两个权重均为 $1/2$，因此输出为 3；如果对两个分片分别归一化，每个分片的权重都会变成 1，相加得到 6，显然不正确。

因此，Attention 的分块计算必须维护跨分片的归一化信息。Ring Attention 等方法可以在逐块处理 KV 时更新 Softmax 的统计量，得到与完整 Attention 一致的结果。当前只需理解这一全局依赖，不必展开在线 Softmax 的具体算法。

### 6. CP 的反向传播

GPU 0 的 Key 和 Value 不仅参与 GPU 0 的 Attention 计算，也参与 GPU 1 的 Attention 计算。所以 GPU 0 上的 Key 梯度来自多个计算分支：

$$
G_{K^{(0)}}=G_{K^{(0)}}^{\text{local}}+G_{K^{(0)}}^{\text{remote}}.
$$

Value 梯度同理。远程部分由 GPU 1 使用这些 KV 的计算产生，必须通过通信传回并聚合，才能继续对 GPU 0 的前序计算正确求导。

与此同时，各 GPU 持有相同的模型参数，但分别处理不同 Token 的计算，因此还需要对各分片产生的参数梯度贡献进行聚合，并按照完整训练损失的定义正确归一化。

由此可见，CP 的通信不仅发生在前向传播中的 KV 获取，还发生在反向传播中的 KV 相关梯度计算及参数梯度聚合。

### 7. CP 的资源开销

设上下文并行规模为 $c$，序列长度为 $S$。均匀划分后，每张 GPU 主要处理 $S/c$ 个 Token，因此许多与 Token 数量线性相关的激活值可以降至原来的约 $1/c$。实际降低幅度还与 KV 缓冲区、Attention 实现和其他临时张量有关。

| 数据 | CP 的影响 |
|---|---|
| 模型参数 | 组内各 GPU 保存相同模型参数 |
| 优化器状态 | 默认存在重复，可结合 ZeRO 分片 |
| 局部序列激活值 | 随本地 Token 数量减少 |
| KV 与相关梯度 | 需要跨 GPU 交换上下文信息 |
| 参数梯度 | 需要聚合不同序列分片的贡献 |

CP 对长序列训练具有重要价值，但它可能在每个 Attention Layer 中引入通信。论文第 2.2 节认为，在其研究的低带宽 GPU 场景下，这些通信仍然构成显著开销。

## 七、多维并行策略的组合

### 1. PP 与 DP 的 GPU 分组

前面介绍的策略可以同时使用，因为它们划分的是不同的计算维度。例如，可以先将模型划分为多个流水线阶段，再复制多组这样的流水线，使不同流水线分别处理不同训练数据。

设有 8 张 GPU，采用流水线并行规模 $p=4$、数据并行规模 $d=2$。此时存在两条完整的模型流水线，每条流水线包含四张 GPU。

```mermaid
flowchart TD
    A[Global Batch] --> D0[数据子集 0]
    A --> D1[数据子集 1]
    subgraph R0[模型副本 0]
        direction LR
        G0[GPU 0：Stage 0] --> G1[GPU 1：Stage 1]
        G1 --> G2[GPU 2：Stage 2]
        G2 --> G3[GPU 3：Stage 3]
    end
    subgraph R1[模型副本 1]
        direction LR
        G4[GPU 4：Stage 0] --> G5[GPU 5：Stage 1]
        G5 --> G6[GPU 6：Stage 2]
        G6 --> G7[GPU 7：Stage 3]
    end
    D0 --> G0
    D1 --> G4
    G0 <-.-> G4
    G1 <-.-> G5
    G2 <-.-> G6
    G3 <-.-> G7
```

对于每一张 GPU，需要区分两种通信组。

| 分组 | 成员 | 组内计算关系 |
|---|---|---|
| PP Group 0 | GPU 0、1、2、3 | 共同处理副本 0 的不同模型阶段 |
| PP Group 1 | GPU 4、5、6、7 | 共同处理副本 1 的不同模型阶段 |
| DP Group 0 | GPU 0、4 | 相同 Stage 0，处理不同样本 |
| DP Group 1 | GPU 1、5 | 相同 Stage 1，处理不同样本 |
| DP Group 2 | GPU 2、6 | 相同 Stage 2，处理不同样本 |
| DP Group 3 | GPU 3、7 | 相同 Stage 3，处理不同样本 |

例如 GPU 0 与 GPU 1 之间传递阶段输出及反向梯度，以推进模型计算；GPU 0 与 GPU 4 之间则同步 Stage 0 的参数梯度，因为它们持有相同的模型参数，但是处理不同的训练数据。

因此，PP Group 内的 GPU 合起来形成一个模型副本，DP Group 内的 GPU 则负责不同副本中的相同模型部分。

### 2. PP、DP 与 ZeRO 的组合过程

如果进一步在每个 DP Group 中引入 ZeRO-1，则相同 Stage 的模型副本可以共享分片后的优化器状态。

一轮训练的逻辑如下：

```python
# 每张 GPU 属于一个流水线组和一个数据并行组
stage = initialize_local_model_stage(pp_rank)
optimizer = initialize_optimizer_shard(stage, dp_rank)

for global_batch in dataset:
    local_batch = partition_by_dp_rank(global_batch, dp_rank, d)
    zero_local_gradient_buffers(stage)

    # 组内执行各 Micro-batch 的前向、反向传播
    # Forward：接收上一阶段输出，计算并发送本阶段输出
    # Backward：接收后一阶段梯度，累积参数梯度并向前传递输入梯度
    run_pipeline_schedule(stage, local_batch, pp_group)

    # 只与持有相同 Stage 参数的 GPU 进行梯度聚合
    grad_shard = reduce_scatter_sum(stage.gradients, dp_group) / d

    # 使用本地优化器状态更新负责的参数分片
    updated_shard = optimizer.update_local_shard(grad_shard)

    # 恢复下一轮计算所需的完整本地 Stage 参数
    stage.parameters = all_gather(updated_shard, dp_group)
```

该伪代码用于展示组合并行的数据流与状态更新，具体 Pipeline Schedule 留待下一阶段展开。这里采用分片更新者直接接收聚合梯度的通信形式，长期梯度缓冲区仍可按论文的静态显存模型计算；实际训练还可能将通信与计算重叠，并处理混合精度、梯度裁剪等机制。

### 3. 论文静态显存模型的推导

设整个模型包含 $P$ 个参数，流水线并行规模为 $p$，数据并行规模为 $d$。在模型均匀划分且忽略额外参数副本的条件下，每张 GPU 负责的本地参数数量为：

$$
P_{\text{local}}=\frac{P}{p}.
$$

由于 FP16 参数和梯度分别占用 2 Byte，因此：

$$
M_{\text{param}}=\frac{2P}{p},\qquad M_{\text{grad}}=\frac{2P}{p}.
$$

每个 Stage 对应的 Adam 状态可以在其 DP Group 内继续分片。每个参数对应两个 FP32 矩状态，共占 8 Byte，所以每张 GPU 的优化器状态占用为：

$$
M_{\text{optim}}=\frac{8P}{dp}.
$$

将三项相加：

$$
\begin{aligned}
M_{\text{static}}
&=M_{\text{param}}+M_{\text{grad}}+M_{\text{optim}}\\
&=\frac{2P}{p}+\frac{2P}{p}+\frac{8P}{dp}\\
&=\boxed{\frac{4P}{p}+\frac{8P}{dp}}.
\end{aligned}
$$

这就是论文 Section 4.5 给出的静态显存模型。原文使用 $m$ 表示模型参数数量，这里沿用上一篇笔记的记号 $P$。

这个公式也能够说明 PP 和 DP 对静态显存的不同影响：增加 $p$ 会减少每张 GPU 所负责的参数、梯度和优化器状态；固定 $p$ 并增加 $d$ 时，采用上述 ZeRO 分片机制可以进一步减少优化器状态，但本地 Stage 的参数和梯度缓冲区不会随之缩小。

### 4. 13B 模型的显存计算示例

假设使用 64 张 GPU 训练一个包含 130 亿参数的模型，采用 $p=8,d=8$，并结合 ZeRO-1。

$$
\begin{aligned}
M_{\text{param}}&=\frac{2\times13}{8}=3.25\text{ GB},\\
M_{\text{grad}}&=3.25\text{ GB},\\
M_{\text{optim}}&=\frac{8\times13}{8\times8}=1.625\text{ GB}.
\end{aligned}
$$

因此：

$$
M_{\text{static}}=8.125\text{ GB}.
$$

| 策略 | 单卡参数 | 单卡梯度 | 单卡优化器状态 | 静态显存合计 |
|---|---:|---:|---:|---:|
| 普通 DP | 26 GB | 26 GB | 104 GB | 156 GB |
| PP=8 | 3.25 GB | 3.25 GB | 13 GB | 19.5 GB |
| PP=8、DP=8、ZeRO-1 | 3.25 GB | 3.25 GB | 1.625 GB | 8.125 GB |

如果 GPU 的总显存按 24 GB 计算，那么在简化模型下还剩 $24-8.125=15.875$ GB，用于激活值、临时张量和额外缓冲区。进一步扣除临时显存等开销后，才能得到可用于流水线激活值的预算。

这里的数值是公式计算示例，并非论文实际测得的显存占用；Megatron-LM 还可能维护 FP32 参数副本和梯度缓冲区。

### 5. Global Batch 与 Micro-batch 数量

并行规模不仅影响显存，还决定了每条流水线拥有多少可供调度的训练任务。

沿用论文及前置笔记的变量：

| 变量 | 含义 |
|---|---|
| $G$ | Global Batch Size，一轮参数更新处理的样本总数 |
| $b$ | Micro-batch Size，单个 Micro-batch 包含的样本数 |
| $d$ | Data Parallel Size，处理不同样本的模型副本数量 |
| $p$ | Pipeline Parallel Size，普通流水线阶段数 |
| $n$ | 每条流水线处理的 Micro-batch 数量 |

一个 Global Batch 被划分给 $d$ 个数据并行副本，每个副本负责 $G/d$ 个样本。在均匀划分的条件下，将本地数据继续拆成大小为 $b$ 的 Micro-batch，就可以得到：

$$
\boxed{n=\frac{G}{db}},\qquad \boxed{G=dnb}.
$$

如果 $G=128,d=8,b=1$，则每条流水线处理 $n=16$ 个 Micro-batch。

流水线阶段数 $p$ 不直接出现在该公式中，因为一个 Micro-batch 必须经过所有流水线阶段，才能完成完整模型的训练计算。对同一样本进行 TP 或 CP 划分，也不会增加 Global Batch 中独立样本的数量。

### 6. 集群扩展与流水线任务不足

暂时只考虑 PP 和 DP，则 GPU 总数为：

$$
N_{\text{GPU}}=pd.
$$

结合前面的 Batch 关系，可得：

$$
n=\frac{G}{db}=\frac{Gp}{N_{\text{GPU}}b}.
$$

如果固定 $G=128,b=1,p=8$，随着 GPU 数量增加，每条流水线的任务数量变化如下：

| GPU 总数 | PP Size | DP Size | 每条流水线的 Micro-batch 数量 |
|---:|---:|---:|---:|
| 32 | 8 | 4 | 32 |
| 64 | 8 | 8 | 16 |
| 128 | 8 | 16 | 8 |
| 256 | 8 | 32 | 4 |
| 512 | 8 | 64 | 2 |

当 GPU 总数增加、数据并行规模扩大时，原本属于一条流水线的样本会进一步分散到多个模型副本中。当 $n<p$ 时，独立 Micro-batch 数量少于流水线阶段数量，传统流水线难以填满所有阶段。

当然，可以增加 Global Batch Size 来提高每条流水线的任务数量，但是 Batch Size 是模型训练配置的一部分，会影响参数更新频率和训练收敛，不能只从硬件利用率出发无限扩大。

论文 Section 4.4 正是根据 $n\geq p$ 与 $n<p$ 分析不同规模集群中的流水线表现。这里的 GPU 数量与 Batch Size 是用于解释这种关系的示例。

如果还使用 TP 和 CP，在规则的独立并行分组中，GPU 数量关系可扩展为 $N_{\text{GPU}}=pdqc$，其中 $q,c$ 分别表示 TP、CP 规模。在固定 GPU 数量与 PP、TP 配置时，增大 CP 规模可以减少数据并行副本数量，从而间接增加每条流水线的 Micro-batch 数量，但会增加 CP 的上下文通信。

另一种思路是在不增加 GPU 数量和 Global Batch Size 的条件下，进一步细分同一个 Micro-batch 内的计算任务。这就引出了序列流水线并行。

## 八、序列流水线并行（SPP）与 CP 的区别

### 1. 两种序列划分方式

CP 和 SPP 都沿着 Token 序列维度划分数据，但它们对模型的分配以及 Slice 的执行方式存在显著差异。

假设一个样本由两个连续 Slice 组成：$X=[X_0,X_1]$，模型包含四个网络层，使用两张 GPU。

采用 CP 时，每张 GPU 持有完整模型，但主要处理一个 Slice：

```mermaid
flowchart LR
    subgraph G0[GPU 0：Slice 0]
        A0[Layer 0] --> A1[Layer 1]
        A1 --> A2[Layer 2]
        A2 --> A3[Layer 3]
    end
    subgraph G1[GPU 1：Slice 1]
        B0[Layer 0] --> B1[Layer 1]
        B1 --> B2[Layer 2]
        B2 --> B3[Layer 3]
    end
    A0 -. KV .-> B0
    A1 -. KV .-> B1
    A2 -. KV .-> B2
    A3 -. KV .-> B3
```

因此，同一个 Attention Layer 的两个 Slice 位于不同 GPU，计算 Slice 1 的 Attention 时需要跨卡访问 Slice 0 对应的 Key 和 Value。

采用 SPP 时，仍然按照 PP 的方式分配模型：GPU 0 保存 Layer 0、1，GPU 1 保存 Layer 2、3。不同 Slice 都要依次经过所有流水线阶段。

```mermaid
flowchart LR
    subgraph G0[GPU 0：Layer 0-1]
        A0[Slice 0] -->|本地 KV 依赖| A1[Slice 1]
    end
    subgraph G1[GPU 1：Layer 2-3]
        B0[Slice 0] -->|本地 KV 依赖| B1[Slice 1]
    end
    A0 -->|阶段输出| B0
    A1 -->|阶段输出| B1
```

GPU 0 在计算 Slice 0 时，可以将本地各 Attention Layer 产生的 Key 和 Value 保存起来。在后续计算 Slice 1 时，直接读取这些本地 KV 数据。GPU 1 也执行相同的机制，只是负责不同的网络层。

由此，模型阶段之间仍然只需要传递相应 Slice 的阶段输出，而不需要像 CP 一样为每个 Attention Layer 引入额外的跨卡 KV 交换。

### 2. SPP 的计算依赖与调度粒度

在上面的 SPP 图中，水平方向表示同一个 Slice 在不同模型阶段之间的计算依赖；纵向表示同一阶段内部 Slice 之间的因果注意力依赖。

例如，GPU 1 可以在 GPU 0 完成 Slice 0 后立即处理它，此时 GPU 0 可以继续计算 Slice 1。GPU 1 计算 Slice 1 时，则需要同时满足两个条件：上一阶段已经完成该 Slice 的计算；本阶段中先前 Slice 对应的 KV 数据已经可用。

这一性质使得同一个样本内部的部分计算也能够在不同 GPU 上重叠执行，进一步增加流水线中的任务数量。

反向传播时，较早 Slice 的 Key 和 Value 可能参与较晚 Slice 的计算，因此它们的梯度也需要累积来自后续 Slice 的贡献。SPP 必须保留正确的中间数据，并遵守这些依赖关系。相关计算图及反向执行顺序将在后续专门的 SPP 笔记中推导。

### 3. CP 与 SPP 的对比

| 对比项 | CP | SPP |
|---|---|---|
| 序列划分 | 将同一样本的 Token 分配到不同 GPU | 将同一样本划分为多个流水线任务 |
| 模型参数分配 | CP 组内复制相同模型部分 | 各流水线阶段负责不同模型部分 |
| 单个 Slice 的执行 | 主要由其所属 CP GPU 处理 | 依次经过全部流水线阶段 |
| 跨 Slice KV 依赖 | 可能需要跨 GPU 通信 | 对应 Attention 层在本地保存 KV |
| Slice 数量 | 与 CP 并行配置有关 | 无需为每个 Slice 分配新 GPU |
| 主要代价 | 层内上下文通信 | 切片依赖、调度复杂度及算子效率 |

在 SPP 中，切片不会引入 CP 式的层内上下文通信。固定模型阶段划分时，分片后的阶段边界张量总量原则上可以与未切片时一致，但消息次数可能增加，进而带来额外的通信启动开销。如果还使用 VPP，更多模型阶段边界也可能增加通信。

此外，切片数量越多，单次 GEMM 和 Attention 的输入规模越小，算子可能无法充分利用 GPU 的计算资源。所以切片粒度并不能无限缩小。

论文 Section 2.1 介绍的 TeraPipe 已经采用了 SPP 思想。MEPipe 后续的主要创新是在 Slice 级别进一步优化前向、反向传播的执行顺序，而不是首次提出 Token 序列切片。

## 九、并行策略的资源比较

### 1. 计算任务与训练状态

| 策略 | 主要划分对象 | 参数分片 | 优化器状态分片 | 主要通信内容 |
|---|---|:---:|:---:|---|
| DP | 不同样本 | 否 | 否 | 参数梯度 |
| DP + ZeRO-1 | 不同样本、优化器状态 | 否 | 是 | 梯度及更新后的参数 |
| DP + ZeRO-3 | 样本、参数和训练状态 | 是 | 是 | 计算所需参数及梯度 |
| TP | 层内矩阵 | 是 | 是 | 层内局部结果及梯度 |
| PP | 不同网络层 | 是 | 是 | 阶段输出及激活梯度 |
| CP + ZeRO | Token 序列、优化器状态 | 否 | 是 | KV、相关梯度、参数梯度 |
| SPP | 不同网络层、Token 序列 | 是 | 是 | Slice 对应的阶段输出及梯度 |

表中的分片描述对应主要训练状态；实际实现中少量参数可能复制，某些训练状态也可能按照不同策略额外分片。

### 2. 通信的位置与频率

假设模型包含 40 层，采用普通 PP 将其划分为 8 个阶段，每个阶段约包含 5 层。

TP 在网络层内部合并分片计算结果，一个 Micro-batch 可能在每层的前向与反向计算中触发多次集合通信。CP 则需要在 Attention Layer 中获取其他 GPU 的 KV 及相关梯度。PP 主要在阶段边界传递激活值和激活梯度，而同一 Stage 内的网络层计算都在本地完成。DP 的参数梯度同步通常发生在反向传播及更新相关阶段，并有机会与其他计算重叠。

论文 Table 2 对不同并行策略的通信开销给出了定性比较：TP 最高，CP（ZeRO）较高，DP（ZeRO）较低，PP 与 SPP 较低。这反映的是论文所研究的模型和低带宽硬件场景中的设计取向，并不是所有训练配置都必然具有同样的通信开销排序。

分析通信成本时，除了数据总量，还需要考虑通信次数、通信在计算依赖图中的位置、有效带宽以及能否通过调度将通信与计算重叠。

## 十、MEPipe 的并行策略选择

### 1. 硬件约束与并行基础

MEPipe 的出发点是利用 RTX 4090 等消费级 GPU 具有较强计算能力的特点，同时缓解其本地显存容量较小、GPU 间互连带宽较低的问题。

普通 DP 虽然可以提高训练吞吐率，但无法消除每张 GPU 必须保存完整模型的要求。TP 能够直接划分大型参数矩阵，但会引入较频繁的层内通信。PP 则沿模型层划分训练任务，同时将主要通信限制在模型阶段边界，因此成为论文选择的基础并行策略。

在此基础上，数据并行可以利用更多 GPU 处理不同训练样本，而 ZeRO 的优化器状态分片可以进一步降低静态显存占用。这样能够首先解决模型参数和训练状态的分配问题。

### 2. 流水线调度的剩余问题

即使模型已经分配到多张 GPU 上，仍然存在两个核心问题。

其一是激活值的峰值占用。为了提高流水线利用率，需要提前执行多个前向任务，但这些任务的激活值必须保存到对应反向计算完成。其二是任务数量不足。当集群规模扩大，而 Global Batch Size 固定时，每条流水线拥有的独立 Micro-batch 数量会减少，导致大量阶段无法获得可执行任务。

CP 可以进一步减少激活值的局部存储，并通过并行配置的变化影响 Micro-batch 数量，但需要额外交换上下文数据。SPP 利用因果注意力特性将一个样本划分成多个流水线任务，使不同 Slice 的计算能够在阶段之间重叠，同时保留 PP 的通信优势。

```mermaid
flowchart TD
    A[消费级 GPU：显存有限、互连带宽低] --> B[选择 PP 划分模型]
    B --> C[结合 DP 与 ZeRO]
    C --> D[降低静态显存]
    B --> E[流水线调度]
    E --> F[多个前向任务的激活值积累]
    E --> G[Micro-batch 数量不足]
    F --> H[进一步划分 Token 序列]
    G --> H
    H --> I[CP：跨 GPU 分配序列]
    H --> J[SPP：Slice 级流水线]
    I --> K[额外的 Attention 通信]
    J --> L[本地处理 KV 依赖]
    L --> M[SVPP：优化任务顺序与激活值生命周期]
```

然而，切片仅仅减小了单次任务产生的激活值规模。假如仍然需要同时保存所有 Slice 的激活值，峰值显存就未必能够得到充分改善。因此，MEPipe 必须进一步设计 Slice 级前向与反向交错执行的调度机制（SVPP），这构成了论文后续的核心内容。

## 十一、知识衔接

本篇建立的知识可以统一到训练任务的划分与通信依赖中：DP 划分独立样本，PP 划分模型深度，TP 划分层内矩阵，CP 与 SPP 则以不同方式划分 Token 序列。ZeRO 可以在相应并行组内减少训练状态的重复存储。

与论文后续推导直接相关的关系如下：

| 数学关系 | 后续作用 |
|---|---|
| $G=dnb$ | 分析每条流水线可调度的 Micro-batch 数量 |
| $N_{\text{GPU}}=pd$ | 理解 PP 与 DP 的集群规模关系 |
| $M_{\text{static}}=4P/p+8P/(dp)$ | 建立单卡静态显存预算 |
| $Y=[XW_0\quad XW_1]$ | 理解列并行及输出拼接 |
| $Y=X_0W_0+X_1W_1$ | 理解行并行及局部结果聚合 |
| $O=\operatorname{softmax}(QK^T/\sqrt{d_k}+M)V$ | 理解 CP、SPP 的跨 Token 计算依赖 |

接下来，将固定模型的流水线划分，集中研究 GPipe、1F1B、VPP 和 Hanayo 的任务执行时序，进一步推导流水线气泡率与峰值激活显存之间的关系。在此基础上，再进入序列流水线并行的完整计算图以及 MEPipe 的 SVPP 调度生成算法。

## 参考阅读

- MEPipe 原论文 Section 2.1：Pipeline Parallelism。
- Section 2.2 及 Table 2：Other Types of Parallelism，比较 DP、TP、CP、PP 与 SPP。
- Section 3：Overview of MEPipe。
- Section 4.4、Table 3：不同集群规模下的流水线分析。
- Section 4.5：Selection of the SVPP Scheduling Method Variants，包含静态显存模型。
- Section 7.1、7.3：实验并行策略与不同并行配置的性能影响。

原论文：Zhenbo Sun et al. *MEPipe: Democratizing LLM Training with Memory-Efficient Slice-Level Pipeline Scheduling on Cost-Effective Accelerators*. EuroSys 2025. DOI: 10.1145/3689031.3717469。
