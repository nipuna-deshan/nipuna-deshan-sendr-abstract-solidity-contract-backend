# Fee Calculation and Handling System

## Overview

This document explains the comprehensive fee structure and calculation mechanisms within the Sendr bonding curve system. The system implements multiple fee types across different operations to ensure sustainable platform operations while providing value to token creators and administrators.

## Table of Contents

1. [Fee Types Overview](#fee-types-overview)
2. [Fee Calculation Flow](#fee-calculation-flow)
3. [Trading Fees](#trading-fees)
4. [Finalization Fees](#finalization-fees)
5. [Administrative Fees](#administrative-fees)
6. [Fee Configuration](#fee-configuration)
7. [Technical Implementation](#technical-implementation)
8. [API Integration](#api-integration)

## Fee Types Overview

### 🔥 Primary Trading Fees (Most Important)

| Fee Type | Applies To | Description | Rate Range | Recipient |
|----------|------------|-------------|------------|-----------|
| **Sell Admin Fee** | Buy & Sell | Platform fee on ALL transactions | 0-10% (basis points) | Platform (`feeTo` address) |
| **Sell Owner Fee** | Buy & Sell | Creator fee on ALL transactions | 0-10% (basis points) | Token Creator |

> **⚠️ Important**: Despite the name "Sell" in the fee types, these fees are applied to BOTH buy and sell transactions in the current implementation.

### 🏆 Finalization Rewards (When Bonding Target is Reached)

| Fee Type | Description | Rate Range | Recipient |
|----------|-------------|------------|-----------|
| **Creator Fee** | One-time creator reward on graduation | 0-10% (basis points) | Token Creator |
| **Admin Fee** | One-time platform fee on graduation | 0-10% (basis points) | Platform (`feeTo` address) |

### 📋 Additional Fees

| Fee Type | Description | Rate Range | Recipient |
|----------|-------------|------------|-----------|
| **Buy Fee** | Reserved for future use | 0-10% (basis points) | Platform (`feeTo` address) |

### 3. Administrative Fees

| Fee Type | Description | Amount | Recipient |
|----------|-------------|--------|-----------|
| **Deployment Fee** | One-time fee for deploying bonding curve | Fixed ETH amount | Factory Contract |
| **Pool Fee** | Uniswap V3 pool trading fee | 0.05%, 0.3%, or 1% | Uniswap Liquidity Providers |

## Fee Calculation Flow

### 🔥 Buy Transaction Flow (Primary Focus)

```mermaid
graph TD
    A[User sends ETH] --> B[Check bonding target limit]
    B --> C[Calculate Sell Admin Fee if enabled]
    C --> D[Calculate Sell Owner Fee if enabled]
    D --> E[Use FULL ETH amount for token calculation]
    E --> F[Transfer tokens to user]
    F --> G[Send Sell Admin Fee to platform]
    G --> H[Send Sell Owner Fee to creator]
    H --> I[Refund excess ETH if bonding target exceeded]
```

> **🚨 Critical Note**: On buy transactions, fees are calculated from the ETH amount but the FULL ETH amount is still used for token calculation. This means users get tokens based on their full payment, but fees are deducted separately.

**Detailed Buy Calculation Example:**
```javascript
// User sends 1 ETH to buy tokens
const userEthAmount = 1.0; // ETH sent by user
const sellAdminFee = 200; // 2% in basis points (platform fee)
const sellOwnerFee = 150; // 1.5% in basis points (creator fee)

// Step 1: Calculate fees (deducted separately, not from bonding curve calculation)
const adminFeeAmount = (userEthAmount * sellAdminFee) / 10000; // 0.02 ETH
const ownerFeeAmount = (userEthAmount * sellOwnerFee) / 10000; // 0.015 ETH

// Step 2: Calculate tokens using FULL ETH amount (fees don't reduce tokens received)
const ethForBondingCurve = userEthAmount; // 1.0 ETH (full amount)
const tokensReceived = (ethForBondingCurve * tokenReserve) / (ethReserve + ethForBondingCurve);

// Step 3: Execute transfers
// - User receives: tokensReceived (based on full 1 ETH)
// - Platform receives: 0.02 ETH (admin fee)
// - Creator receives: 0.015 ETH (owner fee)
// - Bonding curve reserves updated with full 1 ETH
```

### 🔥 Sell Transaction Flow (Primary Focus)

```mermaid
graph TD
    A[User sells tokens] --> B[Calculate gross ETH output from bonding curve]
    B --> C[Calculate Sell Admin Fee from gross ETH]
    C --> D[Calculate Sell Owner Fee from gross ETH]
    D --> E[Deduct both fees from gross ETH]
    E --> F[Transfer net ETH to user]
    F --> G[Send Sell Admin Fee to platform]
    G --> H[Send Sell Owner Fee to creator]
```

**Detailed Sell Calculation Example:**
```javascript
// User sells 1000 tokens
const tokenAmount = 1000;
const sellAdminFee = 200; // 2% in basis points (platform fee)
const sellOwnerFee = 150; // 1.5% in basis points (creator fee)

// Step 1: Calculate gross ETH output from bonding curve
const grossETH = (tokenAmount * ethReserve) / (tokenReserve + tokenAmount); // e.g., 0.5 ETH

// Step 2: Calculate fees from gross ETH output
const adminFeeAmount = (grossETH * sellAdminFee) / 10000; // 0.01 ETH (2%)
const ownerFeeAmount = (grossETH * sellOwnerFee) / 10000; // 0.0075 ETH (1.5%)

// Step 3: Calculate net ETH for user
const netETHToUser = grossETH - adminFeeAmount - ownerFeeAmount; // 0.4825 ETH

// Step 4: Execute transfers
// - User receives: 0.4825 ETH (gross minus fees)
// - Platform receives: 0.01 ETH (admin fee)
// - Creator receives: 0.0075 ETH (owner fee)
```

### 🏆 Finalization Flow (Creator & Admin Rewards)

```mermaid
graph TD
    A[Bonding target reached] --> B[Calculate actual ETH reserve]
    B --> C[Calculate Creator Fee if enabled]
    C --> D[Calculate Admin Fee if enabled]
    D --> E[Deduct fees from ETH reserve]
    E --> F[Create Uniswap V3 pool with remaining ETH]
    F --> G[Lock LP NFT for creator]
    G --> H[Transfer Creator Fee to creator]
    H --> I[Transfer Admin Fee to platform]
```

**Finalization Fee Calculation Example:**
```javascript
// At finalization with 10 ETH total collected
const totalETHCollected = 10.0; // ETH
const virtualETH = 1.0; // ETH (virtual amount, not available for liquidity)
const actualETHReserve = totalETHCollected - virtualETH; // 9.0 ETH available

// Finalization fee rates
const creatorFee = 500; // 5% in basis points
const adminFee = 300; // 3% in basis points

// Calculate one-time finalization fees
const creatorFeeAmount = (actualETHReserve * creatorFee) / 10000; // 0.45 ETH (5%)
const adminFeeAmount = (actualETHReserve * adminFee) / 10000; // 0.27 ETH (3%)

// ETH remaining for Uniswap liquidity
const ethForLiquidity = actualETHReserve - creatorFeeAmount - adminFeeAmount; // 8.28 ETH

// Final distribution:
// - Creator receives: 0.45 ETH (one-time finalization reward)
// - Platform receives: 0.27 ETH (one-time finalization fee)
// - Uniswap pool gets: 8.28 ETH + all remaining tokens
```

## Fee Configuration

### 🌐 Global Settings (Factory Level)

The factory contract maintains global fee settings that apply to **all newly deployed bonding curves**. Existing curves keep their original settings even when factory settings are updated.

```solidity
struct BondingCurveSettings {
    uint256 virtualEth;          // Virtual ETH for bonding curve math
    uint256 bondingTarget;       // Target ETH to reach for finalization
    uint256 minContribution;     // Minimum ETH per transaction
    uint24 poolFee;              // Uniswap V3 pool fee (3000 = 0.3%)
    
    // 🔥 PRIMARY TRADING FEES (Applied to both buy & sell)
    uint24 sellAdminFee;         // Platform fee (100 = 1%, max 1000 = 10%)
    uint24 sellOwnerFee;         // Creator fee (100 = 1%, max 1000 = 10%)
    
    uint24 buyFee;               // Reserved for future use
    uint24 graduateFee;          // Reserved for future use
    
    // Infrastructure addresses
    address uniswapV3Factory;    // Uniswap V3 factory address
    address positionManager;     // Uniswap V3 position manager
    address weth;                // WETH token address
    address feeTo;               // Platform fee recipient address
    
    // 🏆 FINALIZATION FEES (One-time rewards)
    uint256 creatorFee;          // Creator finalization reward (500 = 5%)
    uint256 adminFee;            // Platform finalization fee (300 = 3%)
    
    // 🎛️ FEE CONTROL FLAGS
    bool isAdminFeeEnabled;      // Master switch for ALL platform fees
    bool isCreatorFeeEnabled;    // Master switch for ALL creator fees
}
```

### 🎛️ Per-Curve Settings (Individual Control)

Each bonding curve inherits settings from the factory at deployment time but maintains them independently:

```javascript
// Get settings for a specific bonding curve
const curveSettings = await bondingCurveContract.getBondingCurveSettings();

console.log('Current fee rates for this curve:');
console.log(`Sell Admin Fee: ${curveSettings.sellAdminFee / 100}%`);
console.log(`Sell Owner Fee: ${curveSettings.sellOwnerFee / 100}%`);
console.log(`Creator Finalization Fee: ${curveSettings.creatorFee / 100}%`);
console.log(`Admin Finalization Fee: ${curveSettings.adminFee / 100}%`);

console.log('Fee enablement status:');
console.log(`Platform fees enabled: ${curveSettings.isAdminFeeEnabled}`);
console.log(`Creator fees enabled: ${curveSettings.isCreatorFeeEnabled}`);
```

### 🔧 Fee Enablement Flags (Master Controls)

The system includes granular control over fee collection with master switches:

| Flag | Controls | Effect When Disabled |
|------|----------|---------------------|
| **`isAdminFeeEnabled`** | All platform fees | `sellAdminFee` and `adminFee` become 0 |
| **`isCreatorFeeEnabled`** | All creator fees | `sellOwnerFee` and `creatorFee` become 0 |

```solidity
// Fee calculation with enablement check
uint256 adminFee = 0;
uint256 ownerFee = 0;

if (settings.isAdminFeeEnabled && settings.sellAdminFee > 0) {
    adminFee = (ethAmount * settings.sellAdminFee) / 10000;
}
if (settings.isCreatorFeeEnabled && settings.sellOwnerFee > 0) {
    ownerFee = (ethAmount * settings.sellOwnerFee) / 10000;
}
```

### 📊 Fee Rate Examples & Recommendations

#### Typical Fee Configurations

**Conservative (Low Fee)**
```javascript
const conservativeSettings = {
    sellAdminFee: 50,    // 0.5% platform fee on trades
    sellOwnerFee: 100,   // 1% creator fee on trades
    creatorFee: 200,     // 2% creator finalization reward
    adminFee: 100,       // 1% platform finalization fee
    isAdminFeeEnabled: true,
    isCreatorFeeEnabled: true
};
```

**Standard (Balanced)**
```javascript
const standardSettings = {
    sellAdminFee: 100,   // 1% platform fee on trades
    sellOwnerFee: 150,   // 1.5% creator fee on trades
    creatorFee: 300,     // 3% creator finalization reward
    adminFee: 200,       // 2% platform finalization fee
    isAdminFeeEnabled: true,
    isCreatorFeeEnabled: true
};
```

**Premium (High Fee)**
```javascript
const premiumSettings = {
    sellAdminFee: 200,   // 2% platform fee on trades
    sellOwnerFee: 300,   // 3% creator fee on trades
    creatorFee: 500,     // 5% creator finalization reward
    adminFee: 300,       // 3% platform finalization fee
    isAdminFeeEnabled: true,
    isCreatorFeeEnabled: true
};
```

### Fee Rate Limits

All percentage fees use basis points (1/100th of a percent):
- 100 basis points = 1%
- 1000 basis points = 10%
- Maximum recommended: 1000 basis points (10%)

## Technical Implementation

### Smart Contract Fee Handling

#### Buy Tokens Implementation (Sell Admin & Owner Fees Applied)
```solidity
function buyTokens(uint256 minTokens, uint256 actualValue) external payable {
    uint256 adminFee = 0;
    uint256 ownerFee = 0;
    
    // 🔥 Calculate fees if enabled (using "sell" fee rates for both buy & sell)
    if (settings.isAdminFeeEnabled && settings.sellAdminFee > 0) {
        adminFee = (actualValue * settings.sellAdminFee) / 10000;
    }
    if (settings.isCreatorFeeEnabled && settings.sellOwnerFee > 0) {
        ownerFee = (actualValue * settings.sellOwnerFee) / 10000;
    }
    
    // 💡 KEY: Calculate tokens using FULL actualValue (fees don't reduce token output)
    uint256 tokensToReceive = BondingMath.calculateTokensForETH(
        ethReserve, tokenReserve, actualValue
    );
    
    // Update bonding curve state with full ETH amount
    ethReserve += actualValue;
    tokenReserve -= tokensToReceive;
    totalETHCollected += actualValue;
    
    // Transfer tokens to buyer
    token.safeTransfer(msg.sender, tokensToReceive);
    
    // 🔥 Transfer fees separately (in addition to bonding curve update)
    if (settings.isAdminFeeEnabled && adminFee > 0) {
        payable(settings.feeTo).sendValue(adminFee);
    }
    if (settings.isCreatorFeeEnabled && ownerFee > 0) {
        payable(creator).sendValue(ownerFee); // Always to original creator
    }
    
    emit TokensPurchased(msg.sender, actualValue, tokensToReceive, 
                        currentPrice, ethReserve, tokenReserve, adminFee, ownerFee, ethToRefund);
}
```

#### Sell Tokens Implementation (Fees Deducted from Output)
```solidity
function sellTokens(uint256 tokenAmount, uint256 minETH) external {
    // 🔥 Calculate gross ETH output and fees using conditional fee rates
    uint256 effectiveAdminFee = settings.isAdminFeeEnabled ? settings.sellAdminFee : 0;
    uint256 effectiveOwnerFee = settings.isCreatorFeeEnabled ? settings.sellOwnerFee : 0;
    
    (uint256 ethToReceive, uint256 adminFee, uint256 ownerFee) = 
        BondingMath.calculateETHForTokens(
            ethReserve, tokenReserve, tokenAmount,
            effectiveAdminFee, effectiveOwnerFee
        );
    
    // Validate sufficient ETH available for output + fees
    uint256 availableETH = ethReserve - settings.virtualEth;
    require(availableETH >= (ethToReceive + adminFee + ownerFee), "InsufficientETH");
    
    // 💡 Update state FIRST (CEI pattern for security)
    ethReserve -= (ethToReceive + adminFee + ownerFee);
    tokenReserve += tokenAmount;
    totalETHCollected = totalETHCollected > ethToReceive ? totalETHCollected - ethToReceive : 0;
    
    // Transfer tokens from user to contract
    token.safeTransferFrom(msg.sender, address(this), tokenAmount);
    
    // 🔥 Execute ETH transfers (net amount to user, fees to recipients)
    payable(msg.sender).sendValue(ethToReceive);
    if (settings.isAdminFeeEnabled && adminFee > 0) {
        payable(settings.feeTo).sendValue(adminFee);
    }
    if (settings.isCreatorFeeEnabled && ownerFee > 0) {
        payable(creator).sendValue(ownerFee); // Always to original creator
    }
    
    emit TokensSold(msg.sender, tokenAmount, ethToReceive, adminFee, ownerFee, 
                   currentPrice, ethReserve, tokenReserve);
}
```

### Backend API Fee Handling

#### Enhanced Buy Quote with Fee Breakdown
```javascript
// Buy quote with detailed fee analysis
async getQuoteForBuy(bondingCurveAddress, ethAmount) {
    const settings = await contract.getBondingCurveSettings();
    
    // 🔥 Calculate fees using "sell" fee rates (applied to both buy & sell)
    const adminFee = settings.isAdminFeeEnabled ? 
        (ethAmount * settings.sellAdminFee) / 10000 : 0;
    const ownerFee = settings.isCreatorFeeEnabled ? 
        (ethAmount * settings.sellOwnerFee) / 10000 : 0;
    
    // 💡 Calculate tokens using FULL ethAmount (key difference from sell)
    const tokensOut = (ethAmount * tokenReserve) / (ethReserve + ethAmount);
    
    return {
        ethAmount,
        tokensOut: ethers.formatUnits(tokensOut, 18),
        adminFee: adminFee.toString(),
        ownerFee: ownerFee.toString(),
        totalFees: (adminFee + ownerFee).toString(),
        pricePerToken: parseFloat(ethAmount) / parseFloat(ethers.formatUnits(tokensOut, 18)),
        feeBreakdown: {
            platformFee: `${(settings.sellAdminFee / 100).toFixed(2)}%`,
            creatorFee: `${(settings.sellOwnerFee / 100).toFixed(2)}%`,
            totalFeeRate: `${((settings.sellAdminFee + settings.sellOwnerFee) / 100).toFixed(2)}%`
        },
        note: "Fees are charged separately; tokens calculated from full ETH amount"
    };
}
```

#### Enhanced Sell Quote with Fee Deduction
```javascript
// Sell quote with fees deducted from output
async getQuoteForSell(bondingCurveAddress, tokenAmount) {
    const settings = await contract.getBondingCurveSettings();
    
    // Calculate gross ETH output from bonding curve
    const grossETH = (tokenAmount * ethReserve) / (tokenReserve + tokenAmount);
    
    // 🔥 Calculate fees from gross output (deducted from user's received amount)
    const adminFee = settings.isAdminFeeEnabled ? 
        (grossETH * settings.sellAdminFee) / 10000 : 0;
    const ownerFee = settings.isCreatorFeeEnabled ? 
        (grossETH * settings.sellOwnerFee) / 10000 : 0;
    
    const netETH = grossETH - adminFee - ownerFee;
    
    return {
        tokenAmount,
        grossEthOut: grossETH.toString(),
        netEthOut: netETH.toString(),
        adminFee: adminFee.toString(),
        ownerFee: ownerFee.toString(),
        totalFeesDeducted: (adminFee + ownerFee).toString(),
        pricePerToken: parseFloat(grossETH) / parseFloat(tokenAmount),
        effectivePrice: parseFloat(netETH) / parseFloat(tokenAmount),
        feeBreakdown: {
            platformFee: `${(settings.sellAdminFee / 100).toFixed(2)}%`,
            creatorFee: `${(settings.sellOwnerFee / 100).toFixed(2)}%`,
            totalFeeRate: `${((settings.sellAdminFee + settings.sellOwnerFee) / 100).toFixed(2)}%`
        },
        note: "Fees deducted from gross ETH output; net amount sent to user"
    };
}
```

#### Transaction Validation
```javascript
// Validate sell transaction feasibility
async validateSell(bondingCurveAddress, tokenAmount) {
    const [ethReserve, settings] = await Promise.all([
        contract.ethReserve(),
        contract.getBondingCurveSettings()
    ]);
    
    const quote = await this.getQuoteForSell(bondingCurveAddress, tokenAmount);
    const virtualEth = parseFloat(ethers.formatEther(settings.virtualEth));
    const availableETH = parseFloat(ethers.formatEther(ethReserve)) - virtualEth;
    const totalRequired = parseFloat(quote.ethOut) + parseFloat(quote.fee);
    
    return {
        canSell: availableETH >= totalRequired,
        availableETH,
        requiredETH: totalRequired,
        shortfall: Math.max(0, totalRequired - availableETH)
    };
}
```

## API Integration

### REST Endpoints for Fee Information

#### Get Current Fee Structure
```http
GET /api/factory/settings
```
**Response:**
```json
{
  "success": true,
  "data": {
    "feeStructure": {
      "trading": {
        "sellAdminFee": "200",
        "sellOwnerFee": "150", 
        "note": "Applied to both buy and sell transactions"
      },
      "finalization": {
        "creatorFee": "500",
        "adminFee": "300"
      },
      "enablement": {
        "isAdminFeeEnabled": true,
        "isCreatorFeeEnabled": true
      }
    },
    "rates": {
      "platformTradingFee": "2.0%",
      "creatorTradingFee": "1.5%", 
      "totalTradingFee": "3.5%",
      "creatorFinalizationReward": "5.0%",
      "platformFinalizationFee": "3.0%"
    }
  }
}
```

#### Get Trading Quote with Fee Breakdown
```http
GET /api/trading/quote/buy/:address?ethAmount=1.0
GET /api/trading/quote/sell/:address?tokenAmount=1000
```

**Buy Quote Response:**
```json
{
  "success": true,
  "data": {
    "quote": {
      "ethAmount": "1.0",
      "tokensOut": "950.0",
      "adminFee": "0.02",
      "ownerFee": "0.015",
      "totalFees": "0.035",
      "pricePerToken": "0.001052",
      "feeBreakdown": {
        "platformFee": "2.00%",
        "creatorFee": "1.50%", 
        "totalFeeRate": "3.50%"
      },
      "note": "Fees charged separately; tokens calculated from full ETH amount"
    }
  }
}
```

**Sell Quote Response:**
```json
{
  "success": true,
  "data": {
    "quote": {
      "tokenAmount": "1000",
      "grossEthOut": "0.5",
      "netEthOut": "0.4825",
      "adminFee": "0.01", 
      "ownerFee": "0.0075",
      "totalFeesDeducted": "0.0175",
      "pricePerToken": "0.0005",
      "effectivePrice": "0.0004825",
      "feeBreakdown": {
        "platformFee": "2.00%",
        "creatorFee": "1.50%",
        "totalFeeRate": "3.50%"
      },
      "note": "Fees deducted from gross ETH output; net amount sent to user"
    }
  }
}
```

## Fee Security Considerations

### Protection Mechanisms

1. **Reentrancy Protection**: All fee transfers use the Checks-Effects-Interactions pattern
2. **Overflow Protection**: Fee calculations use SafeMath operations
3. **Maximum Fee Limits**: Basis points system prevents excessive fees
4. **Flash Loan Protection**: Minimum block delay between transactions
5. **Zero Address Checks**: Validates all recipient addresses

### Fee Recipient Validation
- Platform fees go to configurable `feeTo` address
- Creator fees go to original token creator (immutable)
- Failed transfers revert the entire transaction

## Fee Optimization Tips

### For Token Creators
- **Sell Owner Fee**: You receive a percentage of EVERY transaction (both buys and sells)
- **Creator Fee**: You receive a one-time larger reward when your token graduates to Uniswap
- **Balance Strategy**: Higher ongoing fees may reduce trading volume but provide steady income
- **Growth Strategy**: Lower trading fees with higher finalization rewards encourage more activity
- **Consider disabling creator fees temporarily for maximum early adoption**

### For Traders
- **Buy Transactions**: Fees are charged separately but don't reduce tokens received
- **Sell Transactions**: Fees are deducted from your ETH output  
- **Always check current fee rates before large transactions**
- **Use quote endpoints to understand exact costs before trading**
- **Monitor fee changes that may affect your trading strategy**

### For Platform Operators  
- **Sell Admin Fee**: Consistent revenue from all trading activity
- **Admin Fee**: One-time revenue when tokens graduate successfully
- **Fee enablement flags allow quick adjustments during market conditions**
- **Balance platform sustainability with user acquisition costs**

## Monitoring and Analytics

### Fee Collection Tracking
The system emits events for all fee collections:

```solidity
event TokensPurchased(
    address indexed buyer,
    uint256 ethAmount,
    uint256 tokensOut,
    uint256 currentPrice,
    uint256 ethReserve,
    uint256 tokenReserve,
    uint256 adminFee,
    uint256 ownerFee,
    uint256 ethRefunded
);

event TokensSold(
    address indexed user,
    uint256 tokensIn,
    uint256 ethOut,
    uint256 adminFee,
    uint256 ownerFee,
    uint256 currentPrice,
    uint256 ethReserve,
    uint256 tokenReserve
);
```

### Fee Revenue Analysis
Use the backend API to track:
- Total fees collected per bonding curve
- Fee distribution between platform and creators
- Fee impact on trading volume
- Optimal fee rate analysis

## Troubleshooting Common Fee Issues

### Transaction Reverts
- **"InsufficientETH"**: Bonding curve lacks ETH for sell order + fees
- **"SlippageExceeded"**: Price moved due to fees exceeding slippage tolerance
- **"ContributionTooLow"**: ETH amount below minimum after fees

### Fee Calculation Discrepancies
- Ensure using latest fee settings from contract
- Account for basis points vs. percentage confusion
- Verify fee enablement flags are checked

### Integration Issues
- Always fetch fresh quotes before transactions
- Handle partial fills when bonding target is exceeded
- Implement proper error handling for fee-related failures

## Conclusion

The Sendr fee system provides a flexible, secure foundation for sustainable platform economics while ensuring fair compensation for token creators. The modular design allows for fine-tuned control over fee collection and provides transparency for all participants in the ecosystem.

For additional support or technical questions, refer to the smart contract documentation or contact the development team.