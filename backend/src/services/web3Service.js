const { ethers } = require('ethers');

const logger = require('../utils/logger');

// Contract ABIs (simplified for essential functions)
const FACTORY_ABI = [
  "function getDeploymentFee() external view returns (uint256)",
  "function deployBondingCurveSystem(string calldata name, string calldata symbol, string calldata tokenMetadataURL) external payable returns (address tokenAddress, address bondingCurveAddress)",
  "function getBondingCurveSettings() external view returns (tuple(uint256 virtualEth, uint256 bondingTarget, uint256 minContribution, uint24 poolFee, uint24 sellAdminFee, uint24 sellOwnerFee, uint24 buyFee, uint24 graduateFee, address uniswapV3Factory, address positionManager, address weth, address feeTo, uint256 creatorFee, uint256 adminFee, bool isAdminFeeEnabled, bool isCreatorFeeEnabled))",
  "function updateBondingCurveSettings(tuple(uint256 virtualEth, uint256 bondingTarget, uint256 minContribution, uint24 poolFee, uint24 sellAdminFee, uint24 sellOwnerFee, uint24 buyFee, uint24 graduateFee, address uniswapV3Factory, address positionManager, address weth, address feeTo, uint256 creatorFee, uint256 adminFee, bool isAdminFeeEnabled, bool isCreatorFeeEnabled) newSettings) external",
  "function updateDeploymentFee(uint256 newFee) external",
  "function withdrawFees(address recipient) external",
  "event BondingCurveSystemDeployed(address indexed bondingCurveAddress, address indexed tokenAddress, address indexed owner, string name, string symbol, string tokenMetadataURL)",
  "event BondingCurveSettingsUpdated(tuple(uint256 virtualEth, uint256 bondingTarget, uint256 minContribution, uint24 poolFee, uint24 sellAdminFee, uint24 sellOwnerFee, uint24 buyFee, uint24 graduateFee, address uniswapV3Factory, address positionManager, address weth, address feeTo, uint256 creatorFee, uint256 adminFee, bool isAdminFeeEnabled, bool isCreatorFeeEnabled) newSettings)"
];

const BONDING_CURVE_ABI = [
  "function buyTokens(uint256 minTokens, uint256 actualValue) external payable returns (uint256 tokensToReceive, uint256 adminFee, uint256 ownerFee)",
  "function sellTokens(uint256 tokenAmount, uint256 minETH) external returns (uint256 ethToReceive, uint256 adminFee, uint256 ownerFee)",
  "function finalizeCurve() external",
  "function token() external view returns (address)",
  "function currentPhase() external view returns (uint8)",
  "function ethReserve() external view returns (uint256)",
  "function tokenReserve() external view returns (uint256)",
  "function totalETHCollected() external view returns (uint256)",
  "function isFinalized() external view returns (bool)",
  "function getBondingCurveSettings() external view returns (tuple(uint256 virtualEth, uint256 bondingTarget, uint256 minContribution, uint24 poolFee, uint24 sellAdminFee, uint24 sellOwnerFee, uint24 buyFee, uint24 graduateFee, address uniswapV3Factory, address positionManager, address weth, address feeTo))",
  "event TokensPurchased(address indexed buyer, uint256 ethAmount, uint256 tokensOut, uint256 currentPrice, uint256 ethReserve, uint256 tokenReserve, uint256 adminFee, uint256 ownerFee)",
  "event TokensSold(address indexed user, uint256 tokensIn, uint256 ethOut, uint256 adminFee, uint256 ownerFee, uint256 currentPrice, uint256 ethReserve, uint256 tokenReserve)",
  "event ExcessETHRefunded(address indexed buyer, uint256 refundAmount)",
  "event CurveFinalized(address indexed pool, uint256 lpTokenId)"
];
const TOKEN_ABI = [
  "function name() external view returns (string)",
  "function symbol() external view returns (string)",
  "function decimals() external view returns (uint8)",
  "function totalSupply() external view returns (uint256)",
  "function balanceOf(address account) external view returns (uint256)",
  "function transfer(address to, uint256 amount) external returns (bool)",
  "function transferFrom(address from, address to, uint256 amount) external returns (bool)",
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function allowance(address owner, address spender) external view returns (uint256)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
  "event Approval(address indexed owner, address indexed spender, uint256 value)"
];

class Web3Service {
  constructor() {
    this.provider = null;
    this.factoryContract = null;
    this.bondingCurveContract = null;
    this.isInitialized = false;
  }

  // Helper function to create wallet from either private key or mnemonic
  createWallet(keyOrMnemonic) {
    try {
      // Remove '0x' prefix if present and clean the input
      const cleanInput = keyOrMnemonic.trim().replace(/^0x/, '');
      
      // Check if it's a private key (64 hex characters)
      if (/^[a-fA-F0-9]{64}$/.test(cleanInput)) {
        return new ethers.Wallet('0x' + cleanInput, this.provider);
      }
      
      // If not a private key, treat as mnemonic
      const words = cleanInput.split(' ').filter(word => word.length > 0);
      if (words.length >= 12) {
        // It's a mnemonic phrase
        const wallet = ethers.Wallet.fromPhrase(cleanInput, this.provider);
        logger.info(`Created wallet from mnemonic. Address: ${wallet.address}`);
        return wallet;
      }
      
      throw new Error('Invalid private key or mnemonic phrase format');
    } catch (error) {
      logger.error('Error creating wallet:', error.message);
      throw new Error(`Invalid private key or mnemonic: ${error.message}`);
    }
  }

  async initializeWeb3() {
    try {
      // Initialize provider (using testnet since contracts are deployed there)
      const rpcUrl = process.env.ABSTRACT_TESTNET_RPC_URL || 'https://api.testnet.abs.xyz';
      this.provider = new ethers.JsonRpcProvider(rpcUrl);

      // Test the connection
      const network = await this.provider.getNetwork();
      logger.info(`Connected to Abstract L2 - Chain ID: ${network.chainId}`);

      // Initialize factory contract
      const factoryAddress = process.env.FACTORY_ADDRESS;
      if (!factoryAddress) {
        throw new Error('Factory address not provided in environment variables');
      }

      this.factoryContract = new ethers.Contract(factoryAddress, FACTORY_ABI, this.provider);

      logger.info(`Factory contract initialized at: ${factoryAddress}`);
      this.isInitialized = true;

      return true;
    } catch (error) {
      logger.error('Failed to initialize Web3 service:', error);
      throw error;
    }
  }

  // Admin functions
  async getDeploymentFee() {
    try {
      const fee = await this.factoryContract.getDeploymentFee();
      return ethers.formatEther(fee);
    } catch (error) {
      logger.error('Error getting deployment fee:', error);
      throw error;
    }
  }

  async updateDeploymentFee(newFeeInEth, adminPrivateKey) {
    try {
      const wallet = this.createWallet(adminPrivateKey);
      const factoryWithSigner = this.factoryContract.connect(wallet);
      
      const feeInWei = ethers.parseEther(newFeeInEth.toString());
      const tx = await factoryWithSigner.updateDeploymentFee(feeInWei);
      
      logger.info(`Deployment fee update transaction: ${tx.hash}`);
      const receipt = await tx.wait();
      
      return {
        transactionHash: tx.hash,
        blockNumber: receipt.blockNumber,
        success: true
      };
    } catch (error) {
      logger.error('Error updating deployment fee:', error);
      throw error;
    }
  }



  async getBondingCurveSettings() {
    try {
      const settings = await this.factoryContract.getBondingCurveSettings();
      return {
        virtualEth: ethers.formatEther(settings.virtualEth),
        bondingTarget: ethers.formatEther(settings.bondingTarget),
        minContribution: ethers.formatEther(settings.minContribution),
        poolFee: settings.poolFee.toString(),
        sellAdminFee: settings.sellAdminFee.toString(),
        sellOwnerFee: settings.sellOwnerFee.toString(),
        buyFee: settings.buyFee.toString(),
        graduateFee: settings.graduateFee.toString(),
        uniswapV3Factory: settings.uniswapV3Factory,
        positionManager: settings.positionManager,
        weth: settings.weth,
        feeTo: settings.feeTo,
        creatorFee: settings.creatorFee.toString(),
        adminFee: settings.adminFee.toString(),
        isAdminFeeEnabled: settings.isAdminFeeEnabled,
        isCreatorFeeEnabled: settings.isCreatorFeeEnabled
      };
    } catch (error) {
      logger.error('Error getting bonding curve settings:', error);
      throw error;
    }
  }

  async updateBondingCurveSettings(newSettings, adminPrivateKey) {
    try {
      const wallet = this.createWallet(adminPrivateKey);
      const factoryWithSigner = this.factoryContract.connect(wallet);

      // Convert settings to proper format matching the contract struct
      const settingsStruct = {
        virtualEth: ethers.parseEther(newSettings.virtualEth.toString()),
        bondingTarget: ethers.parseEther(newSettings.bondingTarget.toString()),
        minContribution: ethers.parseEther(newSettings.minContribution.toString()),
        poolFee: newSettings.poolFee,
        sellAdminFee: newSettings.sellAdminFee || newSettings.sellFee || 0,
        sellOwnerFee: newSettings.sellOwnerFee || 0,
        buyFee: newSettings.buyFee,
        graduateFee: newSettings.graduateFee,
        uniswapV3Factory: newSettings.uniswapV3Factory,
        positionManager: newSettings.positionManager,
        weth: newSettings.weth,
        feeTo: newSettings.feeTo,
        creatorFee: newSettings.creatorFee || 0,
        adminFee: newSettings.adminFee || 0,
        isAdminFeeEnabled: newSettings.isAdminFeeEnabled || false,
        isCreatorFeeEnabled: newSettings.isCreatorFeeEnabled || false
      };

      const tx = await factoryWithSigner.updateBondingCurveSettings(settingsStruct);
      
      logger.info(`Bonding curve settings update transaction: ${tx.hash}`);
      const receipt = await tx.wait();
      
      // Listen for BondingCurveSettingsUpdated event
      let eventData = null;
      for (const log of receipt.logs) {
        try {
          const parsed = this.factoryContract.interface.parseLog(log);
          if (parsed.name === 'BondingCurveSettingsUpdated') {
            eventData = {
              virtualEth: ethers.formatEther(parsed.args.newSettings.virtualEth),
              bondingTarget: ethers.formatEther(parsed.args.newSettings.bondingTarget),
              minContribution: ethers.formatEther(parsed.args.newSettings.minContribution),
              poolFee: parsed.args.newSettings.poolFee.toString(),
              sellAdminFee: parsed.args.newSettings.sellAdminFee.toString(),
              sellOwnerFee: parsed.args.newSettings.sellOwnerFee.toString(),
              buyFee: parsed.args.newSettings.buyFee.toString(),
              graduateFee: parsed.args.newSettings.graduateFee.toString(),
              uniswapV3Factory: parsed.args.newSettings.uniswapV3Factory,
              positionManager: parsed.args.newSettings.positionManager,
              weth: parsed.args.newSettings.weth,
              feeTo: parsed.args.newSettings.feeTo,
              creatorFee: parsed.args.newSettings.creatorFee.toString(),
              adminFee: parsed.args.newSettings.adminFee.toString(),
              isAdminFeeEnabled: parsed.args.newSettings.isAdminFeeEnabled,
              isCreatorFeeEnabled: parsed.args.newSettings.isCreatorFeeEnabled
            };
            logger.info('BondingCurveSettingsUpdated event detected:', eventData);
            break;
          }
        } catch (e) {
          // Ignore parsing errors for other events
        }
      }
      
      return {
        transactionHash: tx.hash,
        blockNumber: receipt.blockNumber,
        success: true,
        updatedSettings: eventData
      };
    } catch (error) {
      logger.error('Error updating bonding curve settings:', error);
      throw error;
    }
  }

  async withdrawFees(recipient, adminPrivateKey) {
    try {
      const wallet = this.createWallet(adminPrivateKey);
      const factoryWithSigner = this.factoryContract.connect(wallet);
      
      const tx = await factoryWithSigner.withdrawFees(recipient);
      
      logger.info(`Fee withdrawal transaction: ${tx.hash}`);
      const receipt = await tx.wait();
      
      return {
        transactionHash: tx.hash,
        blockNumber: receipt.blockNumber,
        success: true
      };
    } catch (error) {
      logger.error('Error withdrawing fees:', error);
      throw error;
    }
  }

  // User functions
  async deployToken(name, symbol, tokenMetadataURL, userPrivateKey) {
    try {
      const wallet = this.createWallet(userPrivateKey);
      const factoryWithSigner = this.factoryContract.connect(wallet);
      
      // Automatically fetch the current deployment fee from the contract
      const currentFee = await this.factoryContract.getDeploymentFee();
      logger.info(`Auto-fetched deployment fee: ${ethers.formatEther(currentFee)} ETH`);
      
      const tx = await factoryWithSigner.deployBondingCurveSystem(name, symbol, tokenMetadataURL, {
        value: currentFee
      });
      
      logger.info(`Token deployment transaction: ${tx.hash}`);
      const receipt = await tx.wait();
      
      // Parse events to get deployed addresses
      const event = receipt.logs.find(log => {
        try {
          const parsed = this.factoryContract.interface.parseLog(log);
          return parsed.name === 'BondingCurveSystemDeployed';
        } catch {
          return false;
        }
      });

      if (event) {
        const parsed = this.factoryContract.interface.parseLog(event);
        return {
          transactionHash: tx.hash,
          blockNumber: receipt.blockNumber,
          tokenAddress: parsed.args.tokenAddress,
          bondingCurveAddress: parsed.args.bondingCurveAddress,
          owner: parsed.args.owner,
          name: parsed.args.name,
          symbol: parsed.args.symbol,
          tokenMetadataURL: parsed.args.tokenMetadataURL,
          success: true
        };
      }

      throw new Error('Deployment event not found in transaction receipt');
    } catch (error) {
      logger.error('Error deploying token:', error);
      throw error;
    }
  }

  // Bonding curve functions
  getBondingCurveContract(bondingCurveAddress) {
    return new ethers.Contract(bondingCurveAddress, BONDING_CURVE_ABI, this.provider);
  }

  getTokenContract(tokenAddress) {
    return new ethers.Contract(tokenAddress, TOKEN_ABI, this.provider);
  }

  async getBondingCurveInfo(bondingCurveAddress) {
    try {
      const contract = this.getBondingCurveContract(bondingCurveAddress);
      
      const [
        currentPhase,
        ethReserve,
        tokenReserve,
        totalETHCollected,
        isFinalized,
        settings
      ] = await Promise.all([
        contract.currentPhase(),
        contract.ethReserve(),
        contract.tokenReserve(),
        contract.totalETHCollected(),
        contract.isFinalized(),
        contract.getBondingCurveSettings()
      ]);

      const totalCollectedEth = parseFloat(ethers.formatEther(totalETHCollected));
      const bondingTargetEth = parseFloat(ethers.formatEther(settings.bondingTarget));
      const progressPercentage = bondingTargetEth === 0 ? 0 : Math.min((totalCollectedEth / bondingTargetEth) * 100, 100);

      const ethReserveEth = parseFloat(ethers.formatEther(ethReserve));
      const virtualEth = parseFloat(ethers.formatEther(settings.virtualEth));
      const netEthInCurve = Math.max(ethReserveEth - virtualEth, 0);
      const liveProgressPercentage = bondingTargetEth === 0 ? 0 : Math.min((netEthInCurve / bondingTargetEth) * 100, 100);
      
      // Fix floating point precision issues for remaining ETH calculations
      const remainingETH = bondingTargetEth - totalCollectedEth;
      const liveRemainingETH = bondingTargetEth - netEthInCurve;
      
      // Round to avoid tiny negative values due to floating point precision
      const remainingETHToTarget = Math.max(remainingETH, 0).toString();
      const liveRemainingETHToTarget = Math.max(liveRemainingETH, 0).toString();

      return {
        currentPhase: parseInt(currentPhase.toString()),
        ethReserve: ethers.formatEther(ethReserve),
        tokenReserve: ethers.formatUnits(tokenReserve, 18),
        totalETHCollected: totalCollectedEth.toString(),
        isFinalized,
        progressPercentage: progressPercentage,
        remainingETHToTarget: remainingETHToTarget,
        liveProgressPercentage: liveProgressPercentage,
        liveRemainingETHToTarget: liveRemainingETHToTarget,
        settings: {
          virtualEth: ethers.formatEther(settings.virtualEth),
          bondingTarget: bondingTargetEth.toString(),
          minContribution: ethers.formatEther(settings.minContribution),
          poolFee: settings.poolFee.toString(),
          sellAdminFee: settings.sellAdminFee.toString(),
          sellOwnerFee: settings.sellOwnerFee.toString(),
          buyFee: settings.buyFee.toString(),
          graduateFee: settings.graduateFee.toString(),
          uniswapV3Factory: settings.uniswapV3Factory,
          positionManager: settings.positionManager,
          weth: settings.weth,
          feeTo: settings.feeTo
        }
      };
    } catch (error) {
      logger.error('Error getting bonding curve info:', error);
      throw error;
    }
  }

  async getTokenInfo(tokenAddress) {
    try {
      const contract = this.getTokenContract(tokenAddress);
      
      const [name, symbol, decimals, totalSupply] = await Promise.all([
        contract.name(),
        contract.symbol(),
        contract.decimals(),
        contract.totalSupply()
      ]);

      return {
        name,
        symbol,
        decimals: parseInt(decimals.toString()),
        totalSupply: ethers.formatUnits(totalSupply, decimals)
      };
    } catch (error) {
      logger.error('Error getting token info:', error);
      throw error;
    }
  }

  async getUserContribution(bondingCurveAddress, userAddress) {
    // This function is no longer applicable since we removed prebonding contributions
    // All tokens are now directly traded through buyTokens/sellTokens
    return {
      contribution: '0',
      tokenAllocation: '0'
    };
  }

  // Transaction monitoring
  async getTransactionReceipt(txHash) {
    try {
      const receipt = await this.provider.getTransactionReceipt(txHash);
      return receipt;
    } catch (error) {
      logger.error('Error getting transaction receipt:', error);
      throw error;
    }
  }

  async getBlockNumber() {
    try {
      return await this.provider.getBlockNumber();
    } catch (error) {
      logger.error('Error getting block number:', error);
      throw error;
    }
  }

  // Utility functions
  isValidAddress(address) {
    return ethers.isAddress(address);
  }

  formatEther(value) {
    return ethers.formatEther(value);
  }

  parseEther(value) {
    return ethers.parseEther(value.toString());
  }

  // Safe parseEther that handles high precision decimals by rounding to 18 decimal places
  safeParseEther(value) {
    try {
      // Convert to number, round to 18 decimal places, then convert back to string
      const numValue = typeof value === 'string' ? parseFloat(value) : value;
      const roundedValue = Math.floor(numValue * 1e18) / 1e18;
      return ethers.parseEther(roundedValue.toFixed(18));
    } catch (error) {
      // Fallback: try to parse the original value, if that fails, use 0
      try {
        return ethers.parseEther(value.toString());
      } catch (fallbackError) {
        logger.warn(`Failed to parse ether value: ${value}, using 0 as fallback`);
        return ethers.parseEther('0');
      }
    }
  }

  // Enhanced error decoder to provide better error messages for transaction reverts
  async decodeTransactionError(error, contractAddress = null) {
    try {
      // Check if it's a transaction execution revert
      if (error.code === 'CALL_EXCEPTION') {
        const enhancedError = {
          type: 'TRANSACTION_REVERT',
          originalError: error.message,
          contractAddress: contractAddress || error.transaction?.to,
          transactionHash: error.receipt?.hash || error.transaction?.hash,
          gasUsed: error.receipt?.gasUsed?.toString(),
          status: error.receipt?.status,
          data: error.data || error.receipt?.data,
          reason: error.reason || 'Transaction execution failed'
        };

        // Try to decode specific error types based on error data
        if (error.data) {
          // Common error signatures
          const errorSignatures = {
            '0x118cdaa7': 'OnlyOwner: caller is not the owner',
            '0xe0444269': 'InvalidPhase: operation not allowed in current phase', 
            '0x8199f5f3': 'InsufficientBalance: insufficient token balance',
            '0x5c3265c6': 'InsufficientPayment: payment amount too low',
            '0x': 'GenericRevert: transaction reverted without specific reason'
          };

          const errorSig = error.data.substring(0, 10);
          if (errorSignatures[errorSig]) {
            enhancedError.decodedReason = errorSignatures[errorSig];
          }
        }

        // Add transaction receipt analysis if available
        if (error.receipt) {
          enhancedError.gasAnalysis = {
            gasUsed: error.receipt.gasUsed?.toString(),
            gasLimit: error.transaction?.gasLimit?.toString(),
            gasPrice: error.receipt.gasPrice?.toString(),
            status: error.receipt.status === 1 ? 'success' : 'failed'
          };

          // Analyze logs for events that might give context
          if (error.receipt.logs && error.receipt.logs.length > 0) {
            enhancedError.eventCount = error.receipt.logs.length;
            enhancedError.logs = error.receipt.logs.map(log => ({
              address: log.address,
              topics: log.topics,
              data: log.data
            }));
          }
        }

        return enhancedError;
      }

      // Handle other types of errors
      if (error.code === 'INVALID_ARGUMENT') {
        return {
          type: 'INVALID_ARGUMENT',
          originalError: error.message,
          argument: error.argument,
          value: error.value,
          reason: 'Invalid input parameter provided'
        };
      }

      if (error.code === 'NETWORK_ERROR') {
        return {
          type: 'NETWORK_ERROR',
          originalError: error.message,
          reason: 'Network connection issue or RPC error'
        };
      }

      if (error.code === 'NUMERIC_FAULT') {
        return {
          type: 'NUMERIC_FAULT',
          originalError: error.message,
          operation: error.operation,
          fault: error.fault,
          value: error.value,
          reason: 'Number formatting or precision issue'
        };
      }

      // Default error handling
      return {
        type: 'UNKNOWN_ERROR',
        originalError: error.message,
        code: error.code,
        reason: error.reason || 'Unknown error occurred'
      };

    } catch (decodeError) {
      logger.error('Error decoding transaction error:', decodeError);
      return {
        type: 'DECODE_ERROR',
        originalError: error.message,
        reason: 'Failed to decode error details'
      };
    }
  }

  // Wrapper for contract calls with enhanced error handling
  async safeContractCall(contractMethod, contractAddress, methodName, ...args) {
    try {
      logger.info(`Calling ${methodName} on contract ${contractAddress}`);
      const result = await contractMethod(...args);
      logger.info(`Successfully called ${methodName}`);
      return result;
    } catch (error) {
      logger.error(`Error calling ${methodName} on ${contractAddress}:`, error);
      const decodedError = await this.decodeTransactionError(error, contractAddress);
      
      // Throw enhanced error with better context
      const enhancedError = new Error(`${methodName} failed: ${decodedError.reason}`);
      enhancedError.decodedError = decodedError;
      enhancedError.originalError = error;
      throw enhancedError;
    }
  }

  // Enhanced transaction execution with better error handling
  async executeTransaction(contractWithSigner, methodName, args = [], options = {}) {
    try {
      logger.info(`Executing transaction: ${methodName}`);
      const tx = await contractWithSigner[methodName](...args, options);
      logger.info(`Transaction submitted: ${tx.hash}`);
      
      const receipt = await tx.wait();
      logger.info(`Transaction confirmed: ${tx.hash} in block ${receipt.blockNumber}`);
      
      return { tx, receipt };
    } catch (error) {
      logger.error(`Transaction ${methodName} failed:`, error);
      const decodedError = await this.decodeTransactionError(error);
      
      // Create enhanced error response
      const enhancedError = new Error(`Transaction ${methodName} failed: ${decodedError.reason}`);
      enhancedError.decodedError = decodedError;
      enhancedError.originalError = error;
      
      throw enhancedError;
    }
  }

  // Utility function to safely round decimal values to prevent precision issues
  safePrecisionRound(value, decimals = 18) {
    const multiplier = Math.pow(10, decimals);
    return Math.floor(parseFloat(value) * multiplier) / multiplier;
  }

  // Trading functions
  async buyTokens(bondingCurveAddress, actualEthToUse, ethAmountWithFee, minTokens, userPrivateKey) {
    try {
      // Validate input parameters to prevent overflow
      const maxEthAmount = 1000; // 1000 ETH max per transaction
      const maxTokenAmount = 1e15; // Max token amount to prevent overflow
      
      if (parseFloat(actualEthToUse) > maxEthAmount || parseFloat(ethAmountWithFee) > maxEthAmount) {
        throw new Error(`ETH amount too large. Maximum allowed: ${maxEthAmount} ETH`);
      }
      
      if (parseFloat(minTokens) > maxTokenAmount) {
        throw new Error(`Token amount too large. Maximum allowed: ${maxTokenAmount}`);
      }

      const wallet = this.createWallet(userPrivateKey);
      const contract = this.getBondingCurveContract(bondingCurveAddress);
      const contractWithSigner = contract.connect(wallet);
      const actualValue = ethers.parseEther(actualEthToUse.toString());
      const value = ethers.parseEther(ethAmountWithFee.toString());
      const minTokensWei = ethers.parseUnits(minTokens.toString(), 18);

      // Execute the buy transaction with enhanced error handling
      const { tx, receipt } = await this.executeTransaction(
        contractWithSigner,
        'buyTokens',
        [minTokensWei, actualValue],
        { value }
      );

      logger.info(`Buy tokens transaction confirmed: ${tx.hash}`);

      // Parse events to get actual tokens received and any refunds
      let tokensReceived = '0';
      let actualEthSpent = actualEthToUse.toString();
      let ethRefunded = '0';
      let adminFee = '0';
      let ownerFee = '0';
      let currentPrice = '0';
      let ethReserve = '0';
      let tokenReserve = '0';

      for (const log of receipt.logs) {
        try {
          const parsed = contract.interface.parseLog(log);
          if (parsed.name === 'TokensPurchased') {
            tokensReceived = ethers.formatUnits(parsed.args.tokensOut, 18);
            actualEthSpent = ethers.formatEther(parsed.args.ethAmount);
            adminFee = ethers.formatEther(parsed.args.adminFee);
            ownerFee = ethers.formatEther(parsed.args.ownerFee);
            currentPrice = ethers.formatUnits(parsed.args.currentPrice, 18);
            ethReserve = ethers.formatUnits(parsed.args.ethReserve, 18);
            ethRefunded = (parseFloat(parsed.args.ethRefunded) || 0).toString();
            tokenReserve = ethers.formatUnits(parsed.args.tokenReserve, 18);
          } else if (parsed.name === 'ExcessETHRefunded') {
            ethRefunded = ethers.formatEther(parsed.args.refundAmount);
          }
        } catch (e) {
          // Ignore parsing errors for other events
        }
      }

      return {
        transactionHash: tx.hash,
        blockNumber: receipt.blockNumber,
        buyer: wallet.address,
        ethAttempted: actualEthToUse,
        ethSpent: actualEthSpent,
        adminFee,
        ownerFee,
        currentPrice,
        ethReserve,
        tokenReserve,
        ethRefunded,
        tokensReceived,
        success: true
      };
    } catch (error) {
      logger.error('Error buying tokens:', error);
      
      // If it's already an enhanced error, just throw it
      if (error.decodedError) {
        throw error;
      }
      
      // Otherwise, decode and enhance the error
      const decodedError = await this.decodeTransactionError(error, bondingCurveAddress);
      const enhancedError = new Error(`Buy tokens failed: ${decodedError.reason}`);
      enhancedError.decodedError = decodedError;
      enhancedError.originalError = error;
      
      throw enhancedError;
    }
  }

  async sellTokens(bondingCurveAddress, tokenAmount, minEth, userPrivateKey) {
    try {
      const wallet = this.createWallet(userPrivateKey);
      const contract = this.getBondingCurveContract(bondingCurveAddress);
      const contractWithSigner = contract.connect(wallet);

      // Pre-validate the transaction to provide better error messages
      const [currentEthReserve, curveSettings] = await Promise.all([
        contract.ethReserve(),
        contract.getBondingCurveSettings()
      ]);

      // Check ETH availability before proceeding
      const ethReserveAmount = parseFloat(this.formatEther(currentEthReserve));
      const virtualEth = parseFloat(this.formatEther(curveSettings.virtualEth));
      const availableETH = ethReserveAmount - virtualEth;

      // Get quote to calculate required ETH
      const quote = await this.getQuoteForSell(bondingCurveAddress, tokenAmount);
      const totalRequired = parseFloat(quote.ethOut) + parseFloat(quote.fee);

      if (availableETH < totalRequired) {
        const errorDetails = {
          error: 'InsufficientETH',
          message: 'Bonding curve does not have enough ETH to fulfill this sell order',
          details: {
            availableETH: availableETH.toString(),
            requiredETH: totalRequired.toString(),
            shortfall: (totalRequired - availableETH).toString(),
            currentEthReserve: ethReserveAmount.toString(),
            virtualEth: virtualEth.toString(),
            ethOut: quote.ethOut,
            fees: quote.fee
          }
        };
        logger.error('Sell validation failed:', errorDetails);
        throw new Error(JSON.stringify(errorDetails));
      }

      // Get the token address from the bonding curve
      const tokenAddress = await contract.token();
      const tokenContract = this.getTokenContract(tokenAddress);
      const tokenWithSigner = tokenContract.connect(wallet);

      const tokenAmountWei = ethers.parseUnits(tokenAmount.toString(), 18);
      const minEthWei = this.safeParseEther(minEth);

      // Check user's token balance first
      const userBalance = await tokenContract.balanceOf(wallet.address);
      if (userBalance < tokenAmountWei) {
        const errorDetails = {
          error: 'InsufficientTokenBalance',
          message: 'User does not have enough tokens to sell',
          details: {
            userAddress: wallet.address,
            currentBalance: ethers.formatUnits(userBalance, 18),
            requiredAmount: ethers.formatUnits(tokenAmountWei, 18),
            shortfall: ethers.formatUnits(tokenAmountWei - userBalance, 18)
          }
        };
        logger.error('Token balance validation failed:', errorDetails);
        throw new Error(JSON.stringify(errorDetails));
      }

      // Check current allowance
      const currentAllowance = await tokenContract.allowance(wallet.address, bondingCurveAddress);
      
      // If allowance is insufficient, approve the tokens first
      if (currentAllowance < tokenAmountWei) {
        logger.info(`Current allowance: ${ethers.formatUnits(currentAllowance, 18)} GTH`);
        logger.info(`Required amount: ${ethers.formatUnits(tokenAmountWei, 18)} GTH`);
        logger.info('Insufficient allowance. Approving tokens...');
        
        // Approve the bonding curve to spend tokens using enhanced transaction execution
        const { tx: approveTx } = await this.executeTransaction(
          tokenWithSigner,
          'approve',
          [bondingCurveAddress, tokenAmountWei]
        );
        logger.info(`Token approval confirmed: ${approveTx.hash}`);
      }
      
      // Execute the sell transaction with enhanced error handling
      const { tx, receipt } = await this.executeTransaction(
        contractWithSigner,
        'sellTokens',
        [tokenAmountWei, minEthWei]
      );

      logger.info(`Sell tokens transaction confirmed: ${tx.hash}`);

      // Parse events to get actual ETH received
      let ethReceived = '0';
      let ownerFee = '0';
      let currentPrice = '0';
      let ethReserve = '0';
      let tokenReserve = '0';
      for (const log of receipt.logs) {
        try {
          const parsed = contract.interface.parseLog(log);
          if (parsed.name === 'TokensSold') {
            ethReceived = ethers.formatEther(parsed.args.ethOut);
            ownerFee = ethers.formatEther(parsed.args.ownerFee);
            currentPrice = ethers.formatUnits(parsed.args.currentPrice, 18);
            ethReserve = ethers.formatUnits(parsed.args.ethReserve, 18);
            tokenReserve = ethers.formatUnits(parsed.args.tokenReserve, 18);
            break;
          }
        } catch (e) {
          // Ignore parsing errors for other events
        }
      }

      return {
        transactionHash: tx.hash,
        blockNumber: receipt.blockNumber,
        tokensSold: tokenAmount,
        ethReceived,
        ownerFee,
        currentPrice,
        ethReserve,
        tokenReserve,
        success: true
      };
    } catch (error) {
      logger.error('Error selling tokens:', error);
      
      // If it's already an enhanced error, just throw it
      if (error.decodedError) {
        throw error;
      }
      
      // Otherwise, decode and enhance the error
      const decodedError = await this.decodeTransactionError(error, bondingCurveAddress);
      const enhancedError = new Error(`Sell tokens failed: ${decodedError.reason}`);
      enhancedError.decodedError = decodedError;
      enhancedError.originalError = error;
      
      throw enhancedError;
    }
  }

  async getQuoteForBuy(bondingCurveAddress, ethAmount) {
    try {
      const contract = this.getBondingCurveContract(bondingCurveAddress);
      
      // Get current bonding curve state
      const [ethReserve, tokenReserve, settings, totalETHCollected] = await Promise.all([
        contract.ethReserve(),
        contract.tokenReserve(), 
        contract.getBondingCurveSettings(),
        contract.totalETHCollected()
      ]);

      const ethAmountWei = ethers.parseEther(ethAmount.toString());
      const bondingTarget = settings.bondingTarget;
      
      // Check if purchase would exceed bonding target
      let actualEthToUse = ethAmountWei;
      let ethToRefund = 0n;
      let willExceedTarget = false;
      
      if (totalETHCollected + ethAmountWei > bondingTarget) {
        actualEthToUse = bondingTarget - totalETHCollected;
        ethToRefund = ethAmountWei - actualEthToUse;
        willExceedTarget = true;
      }
      
      // Calculate fees first (matching smart contract logic)
      const sellAdminFee = settings.sellAdminFee;
      const sellOwnerFee = settings.sellOwnerFee;
      
      let adminFee = 0n;
      let ownerFee = 0n;
      
      if (sellAdminFee > 0) {
        adminFee = (actualEthToUse * BigInt(sellAdminFee)) / BigInt(10000);
      }
      if (sellOwnerFee > 0) {
        ownerFee = (actualEthToUse * BigInt(sellOwnerFee)) / BigInt(10000);
      }
      
      // Calculate using bonding curve formula (matches smart contract)
      // In the smart contract, the FULL actualEthToUse is used for token calculation, not reduced by fees
      // tokensOut = (actualEthToUse * tokenReserve) / (ethReserve + actualEthToUse)
      const numerator = actualEthToUse * tokenReserve;
      const denominator = ethReserve + actualEthToUse;
      const tokensOut = numerator / denominator;

      return {
        ethAmount,
        ethToUse: ethers.formatEther(actualEthToUse),
        ethToRefund: ethers.formatEther(ethToRefund),
        willExceedTarget,
        tokensOut: ethers.formatUnits(tokensOut, 18),
        adminFee: ethers.formatEther(adminFee),
        ownerFee: ethers.formatEther(ownerFee),
        pricePerToken: parseFloat(ethers.formatEther(actualEthToUse)) / parseFloat(ethers.formatUnits(tokensOut, 18)),
        slippage: '2.5' // Default 2.5% slippage
      };
    } catch (error) {
      logger.error('Error getting buy quote:', error);
      throw error;
    }
  }

  async getQuoteForSell(bondingCurveAddress, tokenAmount) {
    try {
      const contract = this.getBondingCurveContract(bondingCurveAddress);
      
      // Get current bonding curve state
      const [ethReserve, tokenReserve, settings] = await Promise.all([
        contract.ethReserve(),
        contract.tokenReserve(),
        contract.getBondingCurveSettings()
      ]);

      const tokenAmountWei = ethers.parseUnits(tokenAmount.toString(), 18);
      const sellAdminFee = settings.sellAdminFee;
      const sellOwnerFee = settings.sellOwnerFee;
      
      // Calculate using bonding curve formula (matches smart contract)
      // ethOut = (tokenIn * ethReserve) / (tokenReserve + tokenIn)
      const numerator = tokenAmountWei * ethReserve;
      const denominator = tokenReserve + tokenAmountWei;
      const ethOut = numerator / denominator;
      
      // Apply sell fees (admin + owner)
      const adminFeeAmount = (ethOut * BigInt(sellAdminFee)) / BigInt(10000);
      const ownerFeeAmount = (ethOut * BigInt(sellOwnerFee)) / BigInt(10000);
      const totalFeeAmount = adminFeeAmount + ownerFeeAmount;
      const ethAfterFee = ethOut - totalFeeAmount;

      return {
        tokenAmount,
        ethOut: ethers.formatEther(ethAfterFee),
        fee: ethers.formatEther(totalFeeAmount),
        adminFee: ethers.formatEther(adminFeeAmount),
        ownerFee: ethers.formatEther(ownerFeeAmount),
        pricePerToken: parseFloat(ethers.formatEther(ethOut)) / tokenAmount,
        slippage: '2.5' // Default 2.5% slippage
      };
    } catch (error) {
      logger.error('Error getting sell quote:', error);
      throw error;
    }
  }

  async getUserTokenBalance(tokenAddress, userAddress) {
    try {
      const contract = this.getTokenContract(tokenAddress);
      const balance = await contract.balanceOf(userAddress);
      return ethers.formatUnits(balance, 18);
    } catch (error) {
      logger.error('Error getting user token balance:', error);
      throw error;
    }
  }

  async getTokenAllowance(tokenAddress, ownerAddress, spenderAddress) {
    try {
      const contract = this.getTokenContract(tokenAddress);
      const allowance = await contract.allowance(ownerAddress, spenderAddress);
      return ethers.formatUnits(allowance, 18);
    } catch (error) {
      logger.error('Error getting token allowance:', error);
      throw error;
    }
  }

  // Event history functions
  async getTradingHistory(bondingCurveAddress, options = {}) {
    try {
      const { limit = 50, offset = 0, type = null } = options;
      const contract = this.getBondingCurveContract(bondingCurveAddress);

      // Define the events we want to fetch
      const eventFilters = [];
      
      if (!type || type === 'buy') {
        eventFilters.push(contract.filters.TokensPurchased());
      }
      if (!type || type === 'sell') {
        eventFilters.push(contract.filters.TokensSold());
      }

      // Get the latest block number
      const currentBlock = await this.provider.getBlockNumber();
      const fromBlock = Math.max(0, currentBlock - 10000); // Last 10000 blocks (adjust as needed)

      const allEvents = [];

      // Fetch events for each filter
      for (const filter of eventFilters) {
        try {
          const events = await contract.queryFilter(filter, fromBlock, currentBlock);
          
          for (const event of events) {
            const block = await this.provider.getBlock(event.blockNumber);
            
            const tradeData = {
              id: `${event.transactionHash}-${event.logIndex}`,
              transactionHash: event.transactionHash,
              blockNumber: event.blockNumber,
              timestamp: new Date(block.timestamp * 1000),
              user: '',
              type: '',
              ethAmount: '0',
              tokenAmount: '0',
              fee: '0'
            };

            // Parse different event types
            if (event.fragment.name === 'TokensPurchased') {
              tradeData.type = 'buy';
              tradeData.user = event.args.user;
              tradeData.ethAmount = ethers.formatEther(event.args.ethAmount);
              tradeData.tokenAmount = ethers.formatUnits(event.args.tokensOut, 18);
            } else if (event.fragment.name === 'TokensSold') {
              tradeData.type = 'sell';
              tradeData.user = event.args.user;
              tradeData.ethAmount = ethers.formatEther(event.args.ethOut);
              tradeData.tokenAmount = ethers.formatUnits(event.args.tokensIn, 18);
              tradeData.fee = ethers.formatEther(event.args.fee);
            }

            allEvents.push(tradeData);
          }
        } catch (eventError) {
          logger.error(`Error fetching ${filter.fragment?.name || 'unknown'} events:`, eventError);
          // Continue with other events even if one fails
        }
      }

      // Sort by timestamp (newest first)
      allEvents.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

      // Apply pagination
      const paginatedEvents = allEvents.slice(offset, offset + limit);

      return {
        trades: paginatedEvents,
        total: allEvents.length,
        hasMore: offset + limit < allEvents.length
      };

    } catch (error) {
      logger.error('Error getting trading history:', error);
      throw error;
    }
  }

  async getRecentTrades(bondingCurveAddress, count = 10) {
    try {
      const history = await this.getTradingHistory(bondingCurveAddress, { 
        limit: count, 
        offset: 0 
      });
      return history.trades;
    } catch (error) {
      logger.error('Error getting recent trades:', error);
      throw error;
    }
  }

  async getUserTradingHistory(bondingCurveAddress, userAddress, options = {}) {
    try {
      const { limit = 50, offset = 0 } = options;
      const contract = this.getBondingCurveContract(bondingCurveAddress);

      // Get the latest block number
      const currentBlock = await this.provider.getBlockNumber();
      const fromBlock = Math.max(0, currentBlock - 10000);

      // Create filters for the specific user
      const buyFilter = contract.filters.TokensPurchased(userAddress);
      const sellFilter = contract.filters.TokensSold(userAddress);

      const userEvents = [];

      // Fetch user-specific events
      for (const filter of [buyFilter, sellFilter]) {
        try {
          const events = await contract.queryFilter(filter, fromBlock, currentBlock);
          
          for (const event of events) {
            const block = await this.provider.getBlock(event.blockNumber);
            
            const tradeData = {
              id: `${event.transactionHash}-${event.logIndex}`,
              transactionHash: event.transactionHash,
              blockNumber: event.blockNumber,
              timestamp: new Date(block.timestamp * 1000),
              type: '',
              ethAmount: '0',
              tokenAmount: '0',
              fee: '0'
            };

            // Parse different event types
            if (event.fragment.name === 'TokensPurchased') {
              tradeData.type = 'buy';
              tradeData.ethAmount = ethers.formatEther(event.args.ethAmount);
              tradeData.tokenAmount = ethers.formatUnits(event.args.tokensOut, 18);
            } else if (event.fragment.name === 'TokensSold') {
              tradeData.type = 'sell';
              tradeData.ethAmount = ethers.formatEther(event.args.ethOut);
              tradeData.tokenAmount = ethers.formatUnits(event.args.tokensIn, 18);
              tradeData.fee = ethers.formatEther(event.args.fee);
            }

            userEvents.push(tradeData);
          }
        } catch (eventError) {
          logger.error(`Error fetching user events:`, eventError);
        }
      }

      // Sort by timestamp (newest first)
      userEvents.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

      // Apply pagination
      const paginatedEvents = userEvents.slice(offset, offset + limit);

      return {
        trades: paginatedEvents,
        total: userEvents.length,
        hasMore: offset + limit < userEvents.length
      };

    } catch (error) {
      logger.error('Error getting user trading history:', error);
      throw error;
    }
  }

  async approveTokens(tokenAddress, spenderAddress, amount, userPrivateKey) {
    try {
      const wallet = this.createWallet(userPrivateKey);
      const tokenContract = this.getTokenContract(tokenAddress);
      const tokenWithSigner = tokenContract.connect(wallet);

      const amountWei = ethers.parseUnits(amount.toString(), 18);
      
      const tx = await tokenWithSigner.approve(spenderAddress, amountWei);
      logger.info(`Token approval transaction: ${tx.hash}`);
      const receipt = await tx.wait();

      return {
        transactionHash: tx.hash,
        blockNumber: receipt.blockNumber,
        tokenAddress,
        spenderAddress,
        approvedAmount: amount,
        success: true
      };
    } catch (error) {
      logger.error('Error approving tokens:', error);
      throw error;
    }
  }
}

// Create singleton instance
const web3Service = new Web3Service();

const initializeWeb3 = async () => {
  await web3Service.initializeWeb3();
};

module.exports = {
  web3Service,
  initializeWeb3
}; 