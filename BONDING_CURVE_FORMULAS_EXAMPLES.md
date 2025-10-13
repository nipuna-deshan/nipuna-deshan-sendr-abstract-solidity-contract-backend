# Bonding Curve Formulas & Calculation Examples

## Overview

### Understanding FDV (Fully Diluted Valuation)

The **Target FDV** represents the desired market capitalization when the bonding curve graduates to Uniswap:

$$
FDV\ (USD) = Total\ Token\ Supply \times Price\ Per\ Token\ (USD)
$$

$$
Bonding\ Target\ (ETH) = \frac{Target\ FDV\ (USD)}{Current\ ETH\ Price\ (USD)}
$$

For Row 10:

Target FDV = $77,000 USD
ETH Price = $2,500 USD (market price at deployment)
Bonding Target = $77,000 ÷ $2,500 = 30.8 ETH


### Row 10 Parameters (Example Configuration)

| Parameter | Value | Description |
|-----------|-------|-------------|
| **Target FDV** | $77,000 USD | Target Fully Diluted Valuation in USD |
| **ETH Price (assumed)** | $2,500 USD | Current ETH market price for calculations |
| **Target Market (Bonding Target)** | 30.8 ETH | ETH needed to reach finalization (77,000 / 2,500) |
| **Virtual ETH** | 1 ETH | Virtual liquidity for price stability |
| **Initial Token Supply** | 1,000,000,000 tokens | Total tokens available for trading |
| **Pool Fee** | 0.3% (3000) | Uniswap V3 pool trading fee |
| **Sell Admin Fee** | 2% (200 basis points) | Platform fee on trades |
| **Sell Owner Fee** | 1.5% (150 basis points) | Creator fee on trades |
| **Creator Finalization Fee** | 5% (500 basis points) | Creator reward at graduation |
| **Admin Finalization Fee** | 3% (300 basis points) | Platform fee at graduation |

> **Note:** The bonding target of 30.8 ETH is calculated from the target FDV of $77,000 USD divided by the assumed ETH price of $2,500. The actual bonding target will vary based on the ETH price at deployment time.

---

## Table of Contents
1. [Buy Token Calculations](#1-buy-token-calculations)
2. [Sell Token Calculations](#2-sell-token-calculations)
3. [Finalization Calculations](#3-finalization-calculations)
4. [Fee Distribution](#4-fee-distribution)
5. [Complete Trading Scenarios](#5-complete-trading-scenarios)
6. [Key Formulas Summary](#6-key-formulas-summary)
7. [Important Notes](#7-important-notes)

---

## 1. Buy Token Calculations

### Formula 1.1: Tokens Received

When a user buys tokens with ETH, the amount of tokens they receive is:

$$
Tokens_{out} = \frac{ETH_{amount} \times Token_{reserve}}{ETH_{reserve} + ETH_{amount}}
$$

**Where:**
- $ETH_{amount}$ = ETH sent by buyer (full amount, fees don't reduce this)
- $Token_{reserve}$ = Current token liquidity
- $ETH_{reserve}$ = Current ETH liquidity
- $Tokens_{out}$ = Tokens received by buyer

### Formula 1.2: Buy Transaction Fees

Fees are calculated separately and **do not reduce** the tokens received:

$$
Admin\ Fee = \frac{ETH_{amount} \times sellAdminFee}{10000}
$$

$$
Owner\ Fee = \frac{ETH_{amount} \times sellOwnerFee}{10000}
$$

**Important:** Despite being named "sell" fees, these apply to **both buy and sell** transactions.

### Example 1.1: First Buy Transaction (User Buys with 1 ETH)

**Initial State:**
```
ETH_reserve = 1 ETH
Token_reserve = 1,000,000,000 tokens
User sends = 1 ETH
```

**Step 1: Calculate fees (charged separately)**
```
Admin Fee = (1 ETH × 200) / 10000 = 0.02 ETH
Owner Fee = (1 ETH × 150) / 10000 = 0.015 ETH
Total Fees = 0.035 ETH
```

**Step 2: Calculate tokens received (using FULL 1 ETH)**
```
Tokens_out = (1 × 1,000,000,000) / (1 + 1)
           = 1,000,000,000 / 2
           = 500,000,000 tokens
```

**Step 3: Update reserves**
```
New ETH_reserve = 1 + 1 = 2 ETH
New Token_reserve = 1,000,000,000 - 500,000,000 = 500,000,000 tokens
```

**Step 4: Fee distribution**
```
- User receives: 500,000,000 tokens
- Platform (feeTo) receives: 0.02 ETH
- Creator receives: 0.015 ETH
- Bonding curve holds: 2 ETH (in reserves)
```

**Total ETH collected for bonding target:** 1 ETH

### Example 1.2: Second Buy Transaction (User Buys with 5 ETH)

**Current State (after Example 2.1):**
```
ETH_reserve = 2 ETH
Token_reserve = 500,000,000 tokens
User sends = 5 ETH
```

**Step 1: Calculate fees**
```
Admin Fee = (5 × 200) / 10000 = 0.1 ETH
Owner Fee = (5 × 150) / 10000 = 0.075 ETH
Total Fees = 0.175 ETH
```

**Step 2: Calculate tokens received**
```
Tokens_out = (5 × 500,000,000) / (2 + 5)
           = 2,500,000,000 / 7
           = 357,142,857.14 tokens
```

**Step 3: Update reserves**
```
New ETH_reserve = 2 + 5 = 7 ETH
New Token_reserve = 500,000,000 - 357,142,857 = 142,857,143 tokens
```

**Step 4: Fee distribution**
```
- User receives: 357,142,857 tokens
- Platform receives: 0.1 ETH
- Creator receives: 0.075 ETH
- Bonding curve holds: 7 ETH
```

---

## 2. Sell Token Calculations

### Formula 2.1: ETH Received (Gross Output)

When a user sells tokens, the gross ETH output from the bonding curve is:

$$
ETH_{gross} = \frac{Token_{amount} \times ETH_{reserve}}{Token_{reserve} + Token_{amount}}
$$

### Formula 2.2: Sell Transaction Fees (Deducted from Output)

Fees are calculated from the gross ETH output and **deducted** before sending to user:

$$
Admin\ Fee = \frac{ETH_{gross} \times sellAdminFee}{10000}
$$

$$
Owner\ Fee = \frac{ETH_{gross} \times sellOwnerFee}{10000}
$$

$$
ETH_{net} = ETH_{gross} - Admin\ Fee - Owner\ Fee
$$

### Example 2.1: Sell Transaction (User Sells 100,000,000 Tokens)

**Current State:**
```
ETH_reserve = 7 ETH
Token_reserve = 142,857,143 tokens
User sells = 100,000,000 tokens
```

**Step 1: Calculate gross ETH output**
```
ETH_gross = (100,000,000 × 7) / (142,857,143 + 100,000,000)
          = 700,000,000 / 242,857,143
          = 2.8824 ETH
```

**Step 2: Calculate fees (deducted from gross)**
```
Admin Fee = (2.8824 × 200) / 10000 = 0.0576 ETH
Owner Fee = (2.8824 × 150) / 10000 = 0.0432 ETH
Total Fees = 0.1008 ETH
```

**Step 3: Calculate net ETH to user**
```
ETH_net = 2.8824 - 0.0576 - 0.0432 = 2.7816 ETH
```

**Step 4: Update reserves**
```
Total ETH deducted = 2.8824 ETH (gross output)
New ETH_reserve = 7 - 2.8824 = 4.1176 ETH
New Token_reserve = 142,857,143 + 100,000,000 = 242,857,143 tokens
```

**Step 5: Fee distribution**
```
- User receives: 2.7816 ETH (net after fees)
- Platform receives: 0.0576 ETH
- Creator receives: 0.0432 ETH
```

**Total ETH collected reduced to:** 4.1176 ETH

---


## 3. Finalization Calculations

When the bonding target is reached (30.8 ETH = $77,000 FDV at $2,500/ETH), the curve finalizes and creates a Uniswap V3 pool.

### Formula 3.1: Actual ETH Reserve at Finalization

$$
Actual\ ETH\ Reserve = Total\ ETH\ Collected - Virtual\ ETH
$$

$$
Actual\ ETH\ Reserve = 30.8 - 1 = 29.8\ ETH
$$

**In USD terms:** $29.8 \times \$2,500 = \$74,500$ (remaining after virtual ETH)

### Formula 3.2: Creator Finalization Fee

$$
Creator\ Fee\ Amount = \frac{Actual\ ETH\ Reserve \times creatorFee}{10000}
$$

$$
Creator\ Fee\ Amount = \frac{29.8 \times 500}{10000} = 1.49\ ETH
$$

**In USD:** $1.49 \times \$2,500 = \$3,725$ (5% of available reserve)

### Formula 3.3: Admin Finalization Fee

$$
Admin\ Fee\ Amount = \frac{Actual\ ETH\ Reserve \times adminFee}{10000}
$$

$$
Admin\ Fee\ Amount = \frac{29.8 \times 300}{10000} = 0.894\ ETH
$$

**In USD:** $0.894 \times \$2,500 = \$2,235$ (3% of available reserve)

### Formula 3.4: ETH for Uniswap Liquidity

$$
ETH\ for\ Liquidity = Actual\ ETH\ Reserve - Creator\ Fee - Admin\ Fee
$$

$$
ETH\ for\ Liquidity = 29.8 - 1.49 - 0.894 = 27.416\ ETH
$$

**In USD:** $27.416 \times \$2,500 = \$68,540$ worth of liquidity for Uniswap

### Example 3.1: Complete Finalization Breakdown (Row 10)

**At Bonding Target Reached:**
```
Target FDV = $77,000 USD
ETH Price = $2,500 USD
Total ETH Collected = 30.8 ETH (= $77,000)
Virtual ETH = 1 ETH
Actual ETH Reserve = 29.8 ETH (= $74,500)
Remaining Tokens = ~5,000,000 tokens (example)
```

**Step 1: Calculate finalization fees**
```
Creator Fee = (29.8 × 500) / 10000 = 1.49 ETH (5%)
            = $3,725 USD
Admin Fee = (29.8 × 300) / 10000 = 0.894 ETH (3%)
          = $2,235 USD
Total Fees = 2.384 ETH = $5,960 USD
```

**Step 2: Calculate liquidity amounts**
```
ETH for Uniswap = 29.8 - 2.384 = 27.416 ETH
                = $68,540 USD
Tokens for Uniswap = ~5,000,000 tokens (all remaining)
```

**Step 3: Create Uniswap V3 pool**
```
Pool parameters:
- Token pair: TOKEN/WETH
- Fee tier: 0.3% (3000)
- ETH liquidity: 27.416 ETH ($68,540)
- Token liquidity: 5,000,000 tokens
- Price range: Concentrated around current price
- Initial pool FDV: $77,000 USD
```

**Step 4: Lock LP NFT**
```
- LP NFT created by Uniswap position manager
- NFT locked in Lock contract for creator
- Lock duration: 6 months (typical)
- Creator can claim trading fees during lock
- Creator receives NFT after unlock period
```

**Step 5: Final distribution**
```
- Creator receives immediately: 1.49 ETH ($3,725) finalization reward
- Creator receives locked: LP NFT (27.416 ETH + 5M tokens ≈ $68,540+ value)
- Platform receives: 0.894 ETH ($2,235) finalization fee
- Uniswap pool: Live with 27.416 ETH + 5M tokens liquidity
```

### Formula 3.5: Total Creator Earnings at Finalization

$$
Total\ Creator\ Earnings = Trading\ Fees + Finalization\ Fee + LP\ NFT\ Value
$$

**For Row 10 example (assuming trading volume of 100 ETH total):**

```
Trading volume = 100 ETH (buys and sells combined)
                = $250,000 USD at $2,500/ETH
Owner Fee per trade = 1.5%
Trading fees earned = 100 × 0.015 = 1.5 ETH
                    = $3,750 USD

Finalization fee = 1.49 ETH = $3,725 USD

LP NFT value = 27.416 ETH + 5M tokens
             ≈ 27.416 ETH × 2 = 54.832 ETH equivalent (approx)
             ≈ $137,080 USD equivalent

Total Creator Value = 1.5 + 1.49 + 54.832 = 57.822 ETH worth
                    = $144,555 USD worth
```

---

## 4. Fee Distribution

### Fee Recipients Summary

| Fee Type | When Charged | Rate | Recipient | Example (Row 10) |
|----------|--------------|------|-----------|------------------|
| **Sell Admin Fee** | Every buy/sell | 2% (200 bp) | Platform (`feeTo`) | 0.02 ETH per 1 ETH trade |
| **Sell Owner Fee** | Every buy/sell | 1.5% (150 bp) | Token Creator | 0.015 ETH per 1 ETH trade |
| **Creator Fee** | At finalization | 5% (500 bp) | Token Creator | 1.49 ETH (5% of 29.8 ETH) |
| **Admin Fee** | At finalization | 3% (300 bp) | Platform (`feeTo`) | 0.894 ETH (3% of 29.8 ETH) |

### Formula 4.1: Total Platform Revenue

$$
Platform\ Revenue = \sum_{trades} Sell\ Admin\ Fees + Admin\ Finalization\ Fee
$$

### Formula 4.2: Total Creator Revenue

$$
Creator\ Revenue = \sum_{trades} Sell\ Owner\ Fees + Creator\ Finalization\ Fee + LP\ NFT
$$

### Example 4.1: Revenue Analysis (Full Lifecycle)

**Scenario: Token reaches 30.8 ETH target ($77,000 FDV) with 150 ETH total trading volume**

**Trading Phase:**
```
Total buy volume = 100 ETH = $250,000
Total sell volume = 50 ETH = $125,000
Combined volume = 150 ETH = $375,000

Platform trading fees:
Buy fees = 100 × 0.02 = 2.0 ETH = $5,000
Sell fees = 50 × 0.02 = 1.0 ETH = $2,500
Total platform trading = 3.0 ETH = $7,500

Creator trading fees:
Buy fees = 100 × 0.015 = 1.5 ETH = $3,750
Sell fees = 50 × 0.015 = 0.75 ETH = $1,875
Total creator trading = 2.25 ETH = $5,625
```

**Finalization Phase:**
```
Actual ETH reserve = 29.8 ETH = $74,500

Platform finalization fee = 0.894 ETH = $2,235
Creator finalization fee = 1.49 ETH = $3,725
```

**Total Revenue:**
```
Platform Total = 3.0 + 0.894 = 3.894 ETH = $9,735
Creator Total = 2.25 + 1.49 + LP NFT = 3.74 ETH + LP NFT
              = $9,350 + LP NFT

LP NFT Value ≈ 27.416 ETH + remaining tokens
              ≈ $68,540 + token value
              ≈ $137,080 equivalent value (including both assets)

Creator Total Value ≈ $9,350 + $137,080 = $146,430 worth
                    ≈ 58.57 ETH worth at $2,500/ETH
```

---

## 5. Complete Trading Scenarios

### Scenario 5.1: Small Trader Journey

**Alice buys and sells throughout the curve lifecycle:**

**Trade 1: Alice buys with 0.5 ETH (early)**
```
Current price = 4 Gwei/token
ETH_reserve = 2 ETH

Fees:
Admin = 0.5 × 0.02 = 0.01 ETH
Owner = 0.5 × 0.015 = 0.0075 ETH

Tokens received = (0.5 × 500,000,000) / (2 + 0.5)
                = 100,000,000 tokens

Average price = 0.5 / 100,000,000 = 0.000000005 ETH/token
```

**Trade 2: Alice sells 50,000,000 tokens (midpoint)**
```
Current price = 25 Gwei/token
ETH_reserve = 40 ETH

Gross ETH = (50,000,000 × 40) / (20,000,000 + 50,000,000)
          = 28.57 ETH

Fees:
Admin = 28.57 × 0.02 = 0.571 ETH
Owner = 28.57 × 0.015 = 0.429 ETH

Net ETH = 28.57 - 1.0 = 27.57 ETH

Profit = 27.57 - 0.25 = 27.32 ETH (5,464% gain!)
```

### Scenario 5.2: Large Buy Near Finalization

**Bob buys with 10 ETH when 25 ETH already collected:**

```
Current state:
Total collected = 25 ETH = $62,500
Target = 30.8 ETH = $77,000
Space left = 5.8 ETH = $14,500

Bob sends = 10 ETH = $25,000
Actual used = 5.8 ETH (caps at target)
Refunded = 4.2 ETH = $10,500

Fees on 5.8 ETH:
Admin = 5.8 × 0.02 = 0.116 ETH = $290
Owner = 5.8 × 0.015 = 0.087 ETH = $217.50

Tokens received ≈ 8,500,000 tokens (depends on reserves)

Result:
- Bob gets: 8,500,000 tokens + 4.2 ETH refund ($10,500)
- Curve finalizes immediately at $77,000 FDV
- Uniswap pool created with $68,540 liquidity
```

### Scenario 5.3: Failed Sell (Insufficient Liquidity)

**Charlie tries to sell 900,000,000 tokens:**

```
Current state:
ETH_reserve = 5 ETH
Token_reserve = 100,000,000 tokens
Virtual ETH = 1 ETH
Available ETH = 4 ETH

Gross output = (900,000,000 × 5) / (100,000,000 + 900,000,000)
             = 4.5 ETH

Required = 4.5 ETH
Available = 4 ETH

❌ Transaction REVERTS: "InsufficientETH"

Solution: Charlie must sell smaller amounts or wait for more buys
```

---

## 6. Key Formulas Summary

### 6.1 Core AMM Formulas

| Formula | Equation | Use Case |
|---------|----------|----------|
| **Constant Product** | $k = ETH_{reserve} \times Token_{reserve}$ | Maintains invariant |
| **Buy Tokens** | $Tokens_{out} = \frac{ETH_{in} \times Token_{reserve}}{ETH_{reserve} + ETH_{in}}$ | Calculate purchase |
| **Sell Tokens** | $ETH_{out} = \frac{Token_{in} \times ETH_{reserve}}{Token_{reserve} + Token_{in}}$ | Calculate sale |
| **Current Price** | $Price = \frac{ETH_{reserve}}{Token_{reserve}}$ | Spot price |

### 6.2 Fee Formulas

| Fee Type | Formula | Row 10 Value |
|----------|---------|--------------|
| **Sell Admin Fee** | $\frac{Amount \times 200}{10000}$ | 2% |
| **Sell Owner Fee** | $\frac{Amount \times 150}{10000}$ | 1.5% |
| **Creator Finalization** | $\frac{(30.8-1) \times 500}{10000}$ | 1.49 ETH ($3,725) |
| **Admin Finalization** | $\frac{(30.8-1) \times 300}{10000}$ | 0.894 ETH ($2,235) |

### 6.3 Validation Formulas

| Check | Formula | Purpose |
|-------|---------|---------|
| **Bonding Target** | $totalETH + newETH \leq target$ | Prevent over-collection |
| **Available ETH** | $ETH_{reserve} - virtualETH \geq required$ | Ensure sell liquidity |
| **Slippage** | $\frac{received - expected}{expected} \times 100$ | Price impact |

---

## 7. Important Notes

### 7.1 Fee Behavior Differences

**Buy Transactions:**
- ✅ Fees calculated from ETH amount
- ✅ Full ETH amount used for token calculation
- ✅ User gets tokens as if no fees exist
- ✅ Fees charged separately (not from reserves)

**Sell Transactions:**
- ✅ Fees calculated from gross ETH output
- ✅ Fees deducted before sending to user
- ✅ User receives net amount (after fees)
- ✅ All fees come from transaction proceeds

### 7.2 Critical Thresholds (Row 10)

```
Target FDV: $77,000 USD
ETH Price: $2,500 USD (market price at deployment)
Bonding Target: 30.8 ETH (= $77,000 / $2,500, triggers finalization)
Virtual ETH: 1 ETH (minimum reserve, not withdrawable)
Minimum Contribution: 0.001 ETH (configurable, prevents dust)
```

**Important:** The bonding target in ETH will vary based on the ETH market price at deployment time. The target FDV in USD remains constant at $77,000.

### 7.3 Price Impact Guidelines

| Trade Size | Expected Slippage | Recommendation |
|------------|-------------------|----------------|
| < 0.1% of reserve | < 0.1% | Safe |
| 0.1-1% of reserve | 0.1-1% | Acceptable |
| 1-5% of reserve | 1-5% | Caution |
| > 5% of reserve | > 5% | High impact |

### 7.4 Finalization Outcomes

Once 30.8 ETH collected (= $77,000 FDV at $2,500/ETH):
1. ✅ Trading stops on bonding curve
2. ✅ Finalization fees distributed (1.49 ETH creator, 0.894 ETH platform)
3. ✅ Uniswap V3 pool created with 27.416 ETH ($68,540 liquidity)
4. ✅ LP NFT locked for creator (6 months typical)
5. ✅ Token tradeable on Uniswap with deeper liquidity at $77,000 FDV

---


## Conclusion

This document demonstrates all fee calculations and bonding curve formulas using **Row 10 parameters** ($77,000 USD target FDV = 30.8 ETH at $2,500/ETH, 1 ETH virtual). The examples show:

1. ✅ How tokens are calculated for buys and sells
2. ✅ Fee calculation methods and their differences
3. ✅ Finalization process and reward distribution
4. ✅ Real-world trading scenarios with actual numbers


All formulas are production-ready and match the smart contract implementation in `BondingCurve.sol` and `BondingMath.sol`.

---

**For implementation details, see:**
- `FEE_HANDLING_README.md` - Complete fee system documentation
- `contracts/BondingCurve.sol` - Main bonding curve contract
- `contracts/libraries/BondingMath.sol` - Mathematical calculations
- `contracts/Factory.sol` - Configuration and deployment

**Last Updated:** October 13, 2025  
**Configuration:** Row 10 ($77,000 USD target FDV = 30.8 ETH at $2,500/ETH, 1 ETH virtual, 1B tokens)
