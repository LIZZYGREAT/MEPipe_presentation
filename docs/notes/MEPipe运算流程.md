# MEPipe：QKV、跨 Slice 依赖与流水线调度

## 一、计算对象与符号

假设一个样本包含 4 个 Token，沿序列方向划分为两个 Slice，并依次经过多个 Decoder Transformer Layer。

```text
Sample = [x₀, x₁, x₂, x₃]
Slice 0 = [x₀, x₁]
Slice 1 = [x₂, x₃]
```

用 $l$ 表示 Layer 编号，$j$ 表示 Slice 编号。$H_j^{(l)}$ 表示 Slice $j$ 进入 Layer $l$ 时的隐藏状态，$H_j^{(l+1)}$ 是该层的输出，也是下一层的输入。

以单头注意力为例，令每个 Slice 含 $b$ 个 Token，隐藏维度为 $d$，注意力头维度为 $d_k$。

| 变量 | 维度 | 含义 |
|---|---|---|
| $H_j^{(l)}$ | $b\times d$ | 当前层的 Slice 输入 |
| $W_Q^{(l)},W_K^{(l)},W_V^{(l)}$ | $d\times d_k$ | 当前层的可训练投影权重 |
| $Q_j^{(l)},K_j^{(l)},V_j^{(l)}$ | $b\times d_k$ | 当前层、当前 Slice 生成的 QKV |
| $O_j^{(l)}$ | $b\times d_k$ | 当前 Slice 的 Attention 输出 |
| $H_j^{(l+1)}$ | $b\times d$ | 完整 Transformer Block 的输出 |

**同一 Layer 的不同 Slice 共享权重，不同 Layer 使用独立权重。** 不同样本的隐藏状态、QKV 和中间梯度分别维护。

## 二、前向传播：QKV 与跨 Slice 依赖

### 1. 同一 Layer 内的计算

先省略 Layer 上标，只考虑一层。两个 Slice 分别使用相同的权重生成 QKV：

$$
\begin{aligned}
Q_0 &= X_0W_Q,& Q_1 &= X_1W_Q,\\
K_0 &= X_0W_K,& K_1 &= X_1W_K,\\
V_0 &= X_0W_V,& V_1 &= X_1W_V.
\end{aligned}
$$

其中 $X_j$ 是当前层的 Attention 投影输入（实际 Transformer 中通常先对 $H_j$ 做归一化）。Query 与 Key 计算注意力分数，经过 Softmax 后得到权重，再对 Value 加权求和。

将完整序列的 Attention Score 按 Slice 分块：

$$
QK^T =
\begin{bmatrix}Q_0\\Q_1\end{bmatrix}
\begin{bmatrix}K_0^T&K_1^T\end{bmatrix}
=
\begin{bmatrix}
Q_0K_0^T&Q_0K_1^T\\
Q_1K_0^T&Q_1K_1^T
\end{bmatrix}.
$$

Causal Mask 屏蔽未来 Token，因此右上角整个分块均被屏蔽，两个对角分块内部也采用因果掩码：

| Query / Key | $k_0$ | $k_1$ | $k_2$ | $k_3$ |
|---|:---:|:---:|:---:|:---:|
| $q_0$（Slice 0） | ✓ | — | — | — |
| $q_1$（Slice 0） | ✓ | ✓ | — | — |
| $q_2$（Slice 1） | ✓ | ✓ | ✓ | — |
| $q_3$（Slice 1） | ✓ | ✓ | ✓ | ✓ |

于是可以先执行 Slice 0，再执行 Slice 1，而不改变原始 Attention 的数学计算结果。

**Slice 0：**

$$
\begin{aligned}
P_0 &= \operatorname{softmax}_{\mathrm{row}}\left(\frac{Q_0K_0^T}{\sqrt{d_k}}+M_0\right),\\
O_0 &= P_0V_0.
\end{aligned}
$$

$P_0\in\mathbb R^{b\times b}$。计算结束后输出 $O_0$，并在本层保留 $K_0,V_0$ 及反向传播需要的激活值。

**Slice 1：** 读取本层的历史 K/V，与当前 Slice 的 K/V 沿序列维拼接：

$$
\bar K=\begin{bmatrix}K_0\\K_1\end{bmatrix},\qquad
\bar V=\begin{bmatrix}V_0\\V_1\end{bmatrix}.
$$

$$
\begin{aligned}
P_1 &= \operatorname{softmax}_{\mathrm{row}}\left(\frac{Q_1\bar K^T}{\sqrt{d_k}}+M_1\right),\\
O_1 &= P_1\bar V.
\end{aligned}
$$

$P_1\in\mathbb R^{b\times 2b}$，而 $O_1$ 仍为 $b\times d_k$。Softmax 对所有可见的 Key 统一归一化；并非分别对两个 Slice 做 Softmax 后相加。

```mermaid
flowchart LR
    X0["X₀"] --> Q0["Q₀"] --> A0["Attention 0"] --> O0["O₀"]
    X0 --> K0["K₀、V₀"] --> A0
    X1["X₁"] --> Q1["Q₁"] --> A1["Attention 1"] --> O1["O₁"]
    X1 --> K1["K₁、V₁"] --> CAT["沿序列维拼接 K/V"] --> A1
    K0 --> CAT
```

Slice 1 使用自己的 $Q_1$，但使用 $K_0,K_1,V_0,V_1$。**Slice 0 的 Q 不参与 Slice 1 的 Attention。**

### 2. 多个 Layer 之间的数据流

恢复 Layer 上标。对每一层 $l$，都有独立的投影权重：

$$
\begin{aligned}
X_j^{(l)} &= \operatorname{Norm}^{(l)}(H_j^{(l)}),\\
Q_j^{(l)} &= X_j^{(l)}W_Q^{(l)},\\
K_j^{(l)} &= X_j^{(l)}W_K^{(l)},\\
V_j^{(l)} &= X_j^{(l)}W_V^{(l)}.
\end{aligned}
$$

Attention 输出经过输出投影、残差连接和 FFN 等操作，形成 $H_j^{(l+1)}$，再进入下一层。这里采用 pre-norm Decoder 的简化表示。

```mermaid
flowchart TD
    X0["Slice 0 输入"] --> A0
    X1["Slice 1 输入"] --> B0
    subgraph L0["Layer 0"]
        direction TB
        A0["Slice 0：生成本层 QKV"] -->|"K₀⁽⁰⁾、V₀⁽⁰⁾"| B0["Slice 1：生成 QKV 并读取历史 K/V"]
    end
    subgraph L1["Layer 1"]
        direction TB
        A1["Slice 0：重新生成 QKV"] -->|"K₀⁽¹⁾、V₀⁽¹⁾"| B1["Slice 1：生成 QKV 并读取历史 K/V"]
    end
    subgraph L2["Layer 2"]
        direction TB
        A2["Slice 0：重新生成 QKV"] -->|"K₀⁽²⁾、V₀⁽²⁾"| B2["Slice 1：生成 QKV 并读取历史 K/V"]
    end
    A0 -->|"H₀⁽¹⁾"| A1 -->|"H₀⁽²⁾"| A2
    B0 -->|"H₁⁽¹⁾"| B1 -->|"H₁⁽²⁾"| B2
```

| 方向 | 数据 | 用途 |
|---|---|---|
| 同一 Slice，Layer $l\to l+1$ | 隐藏状态 $H_j^{(l+1)}$ | 下一层重新生成 QKV |
| 同一 Layer，Slice $0\to1$ | 本层的 $K_0^{(l)},V_0^{(l)}$ | 后续 Slice 的 Attention |

Layer 0 生成的 K/V 不会直接传给 Layer 1。若两个 Layer 位于不同 GPU，跨卡传输的是层间隐藏状态；跨 Slice 的 K/V 依赖在对应 Layer 所在的 GPU 本地满足。

## 三、反向传播：梯度计算与跨 Slice 累加

### 1. 单个 Attention 的反向计算

约定 $G_Z=\partial L/\partial Z$，其中 $L$ 是本轮训练的损失。反向传播接收输出梯度 $G_O$，沿前向计算图逆向计算。

$$
\begin{aligned}
S &= QK^T/\sqrt{d_k}+M,\\
P &= \operatorname{softmax}_{\mathrm{row}}(S),\\
O &= PV.
\end{aligned}
$$

由 $O=PV$ 得到：

$$
G_V=P^TG_O,\qquad G_P=G_OV^T.
$$

Softmax 对每一行独立求导。对第 $r$ 行：

$$
G_{S,r}=P_r\odot\left(G_{P,r}-\langle G_{P,r},P_r\rangle\right).
$$

再由 $S=QK^T/\sqrt{d_k}+M$ 得到：

$$
G_Q=\frac{G_SK}{\sqrt{d_k}},\qquad
G_K=\frac{G_S^TQ}{\sqrt{d_k}}.
$$

其中被掩码屏蔽的位置不产生有效梯度。以上公式对 Slice 0 的独立 K/V 以及 Slice 1 的拼接 K/V 均适用。

### 2. Slice 1 先反向传播

前向时 $O_0$ 和 $O_1$ 都使用了 $K_0,V_0$，因此它们都会对 $K_0,V_0$ 的梯度作出贡献。

首先计算 Slice 1 的 Attention Backward。由 $G_{O_1}$ 得到 $G_{Q_1},G_{\bar K},G_{\bar V}$，再按前向拼接的边界将后两者拆开：

$$
G_{\bar K}=
\begin{bmatrix}G_{K_0}^{[1]}\\G_{K_1}^{[1]}\end{bmatrix},\qquad
G_{\bar V}=
\begin{bmatrix}G_{V_0}^{[1]}\\G_{V_1}^{[1]}\end{bmatrix}.
$$

上标 $[1]$ 表示梯度来自 Slice 1 的 Attention 计算分支，并非 Layer 编号。

- $G_{Q_1},G_{K_1}^{[1]},G_{V_1}^{[1]}$：用于完成 Slice 1 的投影反向传播。
- $G_{K_0}^{[1]},G_{V_0}^{[1]}$：属于 Slice 0 的梯度贡献，暂存在当前 Layer，等待 Slice 0 的反向传播。

### 3. Slice 0 收集完整梯度

执行 Slice 0 的 Attention Backward，产生自身的 $G_{Q_0},G_{K_0}^{[0]},G_{V_0}^{[0]}$。根据链式法则，一个变量被多个后续计算分支使用时，需要累加所有分支的梯度：

$$
\boxed{
\begin{aligned}
G_{K_0}&=G_{K_0}^{[0]}+G_{K_0}^{[1]},\\
G_{V_0}&=G_{V_0}^{[0]}+G_{V_0}^{[1]}.
\end{aligned}}
$$

```mermaid
flowchart TD
    GO1["G_O₁"] --> B1["Slice 1 Attention Backward"]
    B1 --> OWN1["G_Q₁、G_K₁、G_V₁"] --> PROJ1["Slice 1 投影 Backward"]
    B1 --> CROSS["保存 Slice 0 的 K/V 梯度贡献"]
    GO0["G_O₀"] --> B0["Slice 0 Attention Backward"]
    B0 --> OWN0["Slice 0 自身 K/V 梯度贡献"] --> SUM["累加完整 K/V 梯度"]
    CROSS --> SUM
    B0 --> Q0["G_Q₀"] --> PROJ0["Slice 0 投影 Backward"]
    SUM --> PROJ0
```

例如，若一个 Value 在两条计算分支中的梯度分别为 $1.2$ 和 $0.6$，则完整梯度是 $1.8$，不能遗漏后续 Slice 的贡献。

因此，前向的 K/V 拼接对应反向的梯度拆分与累加。在本文的完整 Slice 级任务粒度下，反向必须先完成 Slice 1，再完成 Slice 0。

### 4. 从 QKV 梯度计算输入梯度与参数梯度

由 $Q_j=X_jW_Q$，矩阵乘法反向传播得到：

$$
G_{X_j}^{(Q)}=G_{Q_j}W_Q^T,\qquad
\Delta G_{W_Q}^{[j]}=X_j^TG_{Q_j}.
$$

K、V 同理。由于同一个输入参与了三次投影，输入梯度为：

$$
\boxed{G_{X_j}=G_{Q_j}W_Q^T+G_{K_j}W_K^T+G_{V_j}W_V^T.}
$$

其中 $G_{K_j},G_{V_j}$ 必须是累加后的完整梯度。例如 Slice 0 的输入梯度为：

$$
\begin{aligned}
G_{X_0}={}&G_{Q_0}W_Q^T\\
&+(G_{K_0}^{[0]}+G_{K_0}^{[1]})W_K^T\\
&+(G_{V_0}^{[0]}+G_{V_0}^{[1]})W_V^T.
\end{aligned}
$$

完成 Transformer Block 其余操作的反向传播（包括归一化、残差和 FFN）后，得到 $G_{H_j^{(l)}}$，传给前一层。$G_{X_j}$ 只是 QKV 投影输入的梯度，并非完整 Block 的输入梯度。

两个 Slice 共享本层权重，因此参数梯度还需要在 Slice 之间累加：

$$
\begin{aligned}
G_{W_Q}&=\sum_{j=0}^{1}X_j^TG_{Q_j},\\
G_{W_K}&=\sum_{j=0}^{1}X_j^TG_{K_j},\\
G_{W_V}&=\sum_{j=0}^{1}X_j^TG_{V_j}.
\end{aligned}
$$

| 梯度累加 | 原因 | 结果用途 |
|---|---|---|
| K/V 梯度贡献累加 | 同一个 K/V 被多个 Slice 的 Attention 使用 | 继续计算该 Slice 的输入和参数梯度 |
| 权重梯度累加 | 不同 Slice、样本使用同一层权重 | 本轮训练结束后统一更新参数 |

### 5. 多 Layer 反向传播的数据流

```mermaid
flowchart LR
    subgraph L0["Layer 0"]
        direction BT
        B01["Slice 1 Backward"] -->|"本层 K/V 梯度贡献"| B00["Slice 0 Backward"]
    end
    subgraph L1["Layer 1"]
        direction BT
        B11["Slice 1 Backward"] -->|"本层 K/V 梯度贡献"| B10["Slice 0 Backward"]
    end
    subgraph L2["Layer 2"]
        direction BT
        B21["Slice 1 Backward"] -->|"本层 K/V 梯度贡献"| B20["Slice 0 Backward"]
    end
    B21 -->|"G_H₁⁽²⁾"| B11 -->|"G_H₁⁽¹⁾"| B01
    B20 -->|"G_H₀⁽²⁾"| B10 -->|"G_H₀⁽¹⁾"| B00
```

Layer 1 的 Slice 0 要完整执行反向传播，必须同时获得 Layer 2 传回的 Slice 0 隐藏状态梯度，以及 Layer 1 的 Slice 1 产生的 K/V 梯度贡献。

## 四、计算图与任务依赖

将一个 Stage（或逻辑 Chunk）上的完整 Slice 级计算表示为 $F_{i,j}$ 和 $B_{i,j}$，其中 $i$ 为逻辑模型块编号，$j$ 为 Slice 编号。以下依赖均针对同一个样本。

```text
Forward：沿模型深度向右，沿序列方向向下

           Block 0       Block 1       Block 2
Slice 0      F₀₀ ─────────→ F₁₀ ─────────→ F₂₀
              │              │              │
              ▼              ▼              ▼
Slice 1      F₀₁ ─────────→ F₁₁ ─────────→ F₂₁

Backward：沿模型深度向左，沿序列方向向上

           Block 0       Block 1       Block 2
Slice 0      B₀₀ ←───────── B₁₀ ←───────── B₂₀
              ▲              ▲              ▲
              │              │              │
Slice 1      B₀₁ ←───────── B₁₁ ←───────── B₂₁
```

| 任务 | 前置任务 | 依赖的数据 |
|---|---|---|
| $F_{i,j}$ | $F_{i-1,j}$ | 上一模型块的输出隐藏状态 |
| $F_{i,j}$ | $F_{i,j-1}$ | 当前块内各层的历史 K/V |
| $B_{i,j}$ | $F_{i,j}$ | 自身前向保存的激活值 |
| $B_{i,j}$ | $B_{i+1,j}$ | 后一模型块传回的隐藏状态梯度 |
| $B_{i,j}$ | $B_{i,j+1}$ | 当前块内各层的后续 Slice 梯度贡献 |

边界处不存在的任务可以忽略。本文调度中，一个样本的全部 Slice 完成前向传播后，最后一个模型块从最后一个 Slice 开始反向传播。不同样本之间没有跨样本 Attention 依赖，可以交错安排，但参数更新要等待本轮梯度累积及必要的同步完成。

## 五、TeraPipe 的序列流水线

原图下半部分展示的是第二节的数据流：水平箭头传递隐藏状态，斜向下箭头表示同一 Attention Layer 的历史 K/V 依赖。一个 Stage 可以包含多个 Layer，每层分别维护自己的 K/V。

原图上半部分采用 3 个 Stage、4 个样本、每个样本 2 个 Slice。蓝色表示 Forward，橙色表示 Backward，颜色深浅区分不同样本，数字 0/1 表示 Slice 编号，白色表示 Bubble。

以下用 `FA0` 表示样本 A 的 Slice 0 前向任务，`BA1` 表示样本 A 的 Slice 1 反向任务；A、B、C、D 对应图中由浅到深的四个样本。时间从原图第一列开始计数。

### 1. 前向流水线的形成

| Stage / 时间 | T1 | T2 | T3 | T4 | T5 | T6 |
|---|---|---|---|---|---|---|
| 0 | FA0 | FA1 | FB0 | FB1 | FC0 | FC1 |
| 1 | — | FA0 | FA1 | FB0 | FB1 | FC0 |
| 2 | — | — | FA0 | FA1 | FB0 | FB1 |

例如 T2：Stage 0 计算 FA1，利用本地 FA0 产生的各层 K/V；Stage 1 同时计算 FA0，利用 Stage 0 传来的 A0 隐藏状态。两项任务均已满足各自的前向依赖，因此可以同时执行。

### 2. 集中前向、集中反向

TeraPipe 仍采用类似 GPipe 的执行策略：直到 T10，四个样本的所有前向任务完成后，才开始反向传播。

```text
Stage 0：FA0 FA1 FB0 FB1 FC0 FC1 FD0 FD1  ···  BD1 BD0 BC1 BC0 BB1 BB0 BA1 BA0
Stage 2：        FA0 FA1 FB0 FB1 FC0 FC1 FD0 FD1 BD1 BD0 BC1 BC0 BB1 BB0 BA1 BA0
```

图中反向按样本 D、C、B、A 执行，同一样本内部按 Slice 1、Slice 0 执行。样本之间的逆序是调度选择，而 Slice 内部的逆序来自计算依赖。

设 $A$ 为单个样本在整个模型上的需保留激活值总量（此处数学符号 $A$ 与样本 A 无关），$n$ 为样本数，$p$ 为 Stage 数，$s$ 为 Slice 数。在论文均匀划分的简化模型下，每次 Forward 保存 $A/(ps)$ 的激活值。

TeraPipe 在首次反向传播前保留了全部 $ns$ 份激活值：

$$
M_{\text{peak}}=ns\cdot\frac{A}{ps}=\frac{nA}{p}.
$$

Figure 3 中每卡峰值为 $4A/3$。切片减小了单次任务，却没有减少所有前向任务同时保留的激活值总量。

## 六、SVPP 的 Slice 级交错调度

Figure 4(a) 使用 4 个 Stage、4 个样本，每个样本 2 个 Slice，不使用 VPP。原图虚线箭头从任务指向其依赖的任务；与前面数据流箭头的方向约定相反。

### 1. 提前执行反向任务

对照图中最浅色的样本 A，跟踪其 Forward 和 Backward，同时观察其他样本插入的位置：

| Stage / 时间 | T1 | T2 | T3 | T4 | T5 | T6 | T7 | T8 | T9 | T10 | T11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 0 | FA0 | FA1 | — | FB0 | — | FB1 | — | FC0 | BA1 | FC1 | BA0 |
| 1 | — | FA0 | FA1 | — | FB0 | — | FB1 | BA1 | FC0 | BA0 | FC1 |
| 2 | — | — | FA0 | FA1 | — | FB0 | BA1 | FB1 | BA0 | FC0 | BB1 |
| 3 | — | — | — | FA0 | FA1 | BA1 | FB0 | BA0 | FB1 | BB1 | FC0 |

T5 结束时样本 A 的全部 Forward 已完成。T6，Stage 3 开始 BA1，将 A1 的隐藏状态梯度传给 Stage 2，并在本地保留 A0 需要的 K/V 梯度贡献。T7，Stage 2 开始 BA1；Stage 3 则插入 FB0。T8，Stage 3 执行 BA0。两个反向任务间隔一个时间单位仍满足依赖，并允许其他样本提前进入流水线。

Stage 0 在 T9 完成 BA1，在 T11 完成 BA0，分别释放对应的激活值。此时其他样本尚未全部完成 Forward，这正是与 TeraPipe 的核心区别。

### 2. 激活值生命周期与显存变化

在论文简化模型中，一次 Forward 增加一份激活值，一次对应的完整 Backward 完成后释放该份激活值。Figure 4(a) 中每份大小为 $A/8$。

```text
Stage 0 时间：  1   2   3   4   5   6   7   8   9  10  11  12  13  14  15
执行任务：    FA0 FA1   — FB0   — FB1   — FC0 BA1 FC1 BA0 FD0 BB1 FD1 BB0
激活值份数：   1   2   2   3   3   4   4   5   4   5   4   5   4   5   4
```

首次反向之前保留 5 份，之后每释放一份便可补充一份新的前向激活值，峰值不再增长：

$$
M_{\text{peak}}=5\times\frac A8=\boxed{\frac58 A}.
$$

部分前向任务虽然数据已经就绪，但仍会被调度器延后，以控制显存占用并配合其他 Stage 的交错执行。SVPP 的重点不是改变 QKV 计算，而是改变计算顺序和激活值的同时存活数量。

## 七、SVPP 与 VPP 的结合

### 1. 物理 Stage 与逻辑 Chunk

VPP=2 将模型划分为 8 个连续的逻辑 Chunk，每个物理 Stage 持有两个 Chunk。若模型有 16 层，则一种均匀划分如下：

| 物理 GPU | 第一轮 Chunk | 第二轮 Chunk |
|---|---|---|
| Stage 0 | C0：L0–1 | C4：L8–9 |
| Stage 1 | C1：L2–3 | C5：L10–11 |
| Stage 2 | C2：L4–5 | C6：L12–13 |
| Stage 3 | C3：L6–7 | C7：L14–15 |

```text
Forward： C0 → C1 → C2 → C3 → C4 → C5 → C6 → C7
GPU：      0    1    2    3    0    1    2    3

Backward：C7 → C6 → C5 → C4 → C3 → C2 → C1 → C0
GPU：      3    2    1    0    3    2    1    0
```

计算依赖仍沿逻辑 Chunk 编号建立，并不沿物理 GPU 编号直接建立。每个 Chunk 的各层仍维护自己的 QKV 和跨 Slice 梯度。

### 2. 两轮前向传播及空位填充

对照 Figure 4(b) 最左侧，Stage 0 的前六个任务为：

| 时间 | T1 | T2 | T3 | T4 | T5 | T6 |
|---|---|---|---|---|---|---|
| 任务 | FA0 | FA1 | FB0 | FB1 | FA0 | FA1 |
| Chunk | C0 | C0 | C0 | C0 | C4 | C4 |

样本 A 的 Slice 0 在 T1–T4 依次执行 C0–C3，T5–T8 依次执行 C4–C7。Slice 1 对应地在 T2–T9 完成这八个 Chunk。

Stage 0 完成 A0、A1 的 C0 后，需要等待它们经过 C1–C3，才能执行 C4。T3、T4 插入样本 B 的 C0 前向任务，可以填充等待空位。

原图左侧的长虚线表示 C4 的 Forward 依赖 C3 的 Forward，虽然物理传输方向为 GPU 3 → GPU 0，但模型深度仍然向前。

### 3. 两轮反向传播

样本 A 在 T9 完成全部 Forward，T10 开始反向传播。

| 时间 | GPU | 任务 |
|---|---|---|
| T10 | Stage 3 | BA1 / C7 |
| T11 | Stage 2 | BA1 / C6 |
| T12 | Stage 1 | BA1 / C5 |
| T13 | Stage 0 | BA1 / C4 |

随后 BA1 的隐藏状态梯度从 C4（GPU 0）传回 C3（GPU 3），继续沿 C3 → C2 → C1 → C0 传播。原图右侧长虚线展示了后续样本的同类回绕依赖。

对于任意 Chunk，BA0 仍需等待该 Chunk 的 BA1 提供 K/V 梯度贡献，也需要等待下一逻辑 Chunk 的 BA0 提供隐藏状态梯度。VPP 不改变这些数学依赖。

### 4. 显存峰值

模型被划分为 $pv=8$ 个 Chunk，序列被划分为 $s=2$ 份，因此单次 Forward 的激活值大小为 $A/16$。Stage 0 第一次 Backward 前的任务为：

```text
时间：  T1   T2   T3   T4   T5   T6   T7   T8   T9   T10  T11  T12  T13
任务：  FA0  FA1  FB0  FB1  FA0  FA1   —   FB0   —   FB1   —   FC0  BA1
Chunk： C0   C0   C0   C0   C4   C4    —   C4    —   C4    —   C0   C4
份数：   1    2    3    4    5    6    6    7    7    8    8    9    8
```

交错调度使峰值保持在 9 份：

$$
M_{\text{peak}}=9\times\frac A{16}=\boxed{\frac9{16}A}.
$$

相比 Figure 4(a)，每个任务计算的层数减半，在均衡计算模型下单个时间格的时长也减半；两图不能仅按格子数量比较总耗时。VPP 增加了模型块边界和跨 GPU 通信次数，但更细的任务可以减少流水线等待时间。

## 八、统一计算关系与显存模型

对物理 GPU $i$，设 $N_{F,i}(t),N_{B,i}(t)$ 分别为截至时刻 $t$ 已完成的前向、完整反向任务数量。在论文均匀划分、忽略临时空间与通信时延、暂不延迟权重梯度计算的模型下：

$$
\boxed{
M_{\text{peak}}=\frac{A}{psv}\max_{i,t}\left[N_{F,i}(t)-N_{B,i}(t)\right].
}
$$

为公平比较，将 TeraPipe 也设为 $p=4,n=4,s=2$（不是 Figure 3 原来的三 Stage 配置）：

| 方法 | 单份激活值大小 | 最大同时保留份数 | 峰值激活值显存 |
|---|---:|---:|---:|
| TeraPipe | $A/8$ | 8 | $A$ |
| SVPP（Figure 4a） | $A/8$ | 5 | $5A/8$ |
| SVPP + VPP（Figure 4b） | $A/16$ | 9 | $9A/16$ |

SPP 沿序列方向缩小任务，VPP 沿模型深度方向缩小任务，SVPP 交错调度 Forward 和 Backward，从而控制激活值的生命周期。三者都必须满足 Attention 所决定的依赖关系：前向在层间传递隐藏状态、在同层 Slice 间共享 K/V；反向在层间传递隐藏状态梯度、在同层 Slice 间累加 K/V 梯度贡献。

> 来源：MEPipe（EuroSys 2025），Section 2.1 / Figure 3（PDF 第 4 页），Section 4.1 / Figure 4（PDF 第 5–6 页），Section 4.3（PDF 第 6 页），Section 4.4 / Table 3（PDF 第 7–8 页）。QKV 数学推导及 Layer 级数据流为辅助理解的补充推导，显存公式采用论文的理想化计量方式，不等同于真实 GPU 的全部显存占用。
