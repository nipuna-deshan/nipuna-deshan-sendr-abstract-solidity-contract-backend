require('dotenv').config();
const { ethers } = require('ethers');

async function initializeWorkingFactory() {
  try {
    // Load configuration from environment variables
    const rpcUrl = process.env.RPC_URL || 'https://api.testnet.abs.xyz';
    const adminMnemonic = process.env.ADMIN_MNEMONIC || process.env.ADMIN_PRIVATE_KEY;
    
    if (!adminMnemonic) {
      throw new Error('❌ ADMIN_MNEMONIC or ADMIN_PRIVATE_KEY must be set in .env file');
    }
    
    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const wallet = adminMnemonic.includes(' ') 
      ? ethers.Wallet.fromPhrase(adminMnemonic, provider)
      : new ethers.Wallet(adminMnemonic, provider);
    
    console.log('🔧 Initializing the working Factory contract...');
    console.log(`Network: ${rpcUrl}`);
    console.log(`Your address: ${wallet.address}`);
    
    // Load contract addresses from environment
    const addresses = {
      Factory: process.env.FACTORY_ADDRESS,
      BondingCurve: process.env.BONDING_CURVE_ADDRESS,
      Lock: process.env.LOCK_ADDRESS,
      TokenImplementation: process.env.TOKEN_IMPLEMENTATION_ADDRESS,
      Foundry: process.env.FOUNDRY_ADDRESS
    };
    
    // Validate required addresses
    if (!addresses.Factory) {
      throw new Error('❌ FACTORY_ADDRESS must be set in .env file');
    }
    if (!addresses.BondingCurve) {
      throw new Error('❌ BONDING_CURVE_ADDRESS must be set in .env file');
    }
    if (!addresses.Lock) {
      throw new Error('❌ LOCK_ADDRESS must be set in .env file');
    }
    if (!addresses.TokenImplementation) {
      throw new Error('❌ TOKEN_IMPLEMENTATION_ADDRESS must be set in .env file');
    }
    
    console.log(`\n📋 Using Contract Addresses:`);
    console.log(`Factory: ${addresses.Factory}`);
    console.log(`BondingCurve: ${addresses.BondingCurve}`);
    console.log(`Lock: ${addresses.Lock}`);
    console.log(`TokenImplementation: ${addresses.TokenImplementation}`);
    console.log(`Foundry: ${addresses.Foundry}`);

    const factoryABI = [
      "function initialize(uint256 factoryFees, address owner, address tokenImpl, address bondingCurveImpl, address lockContractAddr, tuple(uint256 virtualEth, uint256 bondingTarget, uint256 minContribution, uint24 poolFee, uint24 sellAdminFee, uint24 sellOwnerFee, uint24 buyFee, uint24 graduateFee, address uniswapV3Factory, address positionManager, address weth, address feeTo, uint256 creatorFee, uint256 adminFee, bool isAdminFeeEnabled, bool isCreatorFeeEnabled) initialSettings) external",
      "function owner() external view returns (address)",
      "function getDeploymentFee() external view returns (uint256)"
    ];
    
    const factory = new ethers.Contract(addresses.Factory, factoryABI, wallet);
    
    // Check current status
    try {
      const currentOwner = await factory.owner();
      console.log(`Current owner: ${currentOwner}`);
      
      if (currentOwner !== '0x0000000000000000000000000000000000000000') {
        console.log(`✅ Factory already initialized with owner: ${currentOwner}`);
        const deploymentFee = await factory.getDeploymentFee();
        console.log(`Current deployment fee: ${ethers.formatEther(deploymentFee)} ETH`);
        return;
      }
    } catch (e) {
      console.log('Factory not initialized yet, proceeding...');
    }
    
    // Initialize with proper settings (simplified - no prebonding)
    const initialSettings = {
      virtualEth: ethers.parseEther("1.0"),        // 1 ETH virtual liquidity
      bondingTarget: ethers.parseEther(".3"),     // 0.3 ETH bonding target  
      minContribution: ethers.parseEther("0.00003"), // 0.00003 ETH minimum contribution
      poolFee: 3000,                               // 0.3% pool fee (3000 = 0.3%)
      sellAdminFee: 200,                          // 2% sell admin fee (200 = 2%)
      sellOwnerFee: 200,                          // 2% sell owner fee (200 = 2%)
      buyFee: 100,                                // 1% buy fee (100 = 1%)
      graduateFee: 100,                           // 1% graduate fee (100 = 1%)
      uniswapV3Factory: "0x2E17FF9b877661bDFEF8879a4B31665157a960F0", // Uniswap V3 Factory on Abstract testnet
      positionManager: "0x069f199763c045A294C7913E64bA80E5F362A5d7",   // Uniswap V3 Position Manager on Abstract testnet
      weth: "0x9EDCde0257F2386Ce177C3a7FCdd97787F0D841d",  // WETH9 on Abstract testnet
      feeTo: wallet.address,                           // Fee recipient (your address)
      creatorFee: 100,                                // 1% creator fee (100 = 1%)
      adminFee: 100,                                   // 1% admin fee (100 = 1%)
      isAdminFeeEnabled: false,                           // Enable admin fee
      isCreatorFeeEnabled: false                           // Enable creator fee
    };
    
    console.log('\n🚀 Initializing Factory with:');
    console.log(`- Factory Fee: 0.0001 ETH`);
    console.log(`- Owner: ${wallet.address}`);
    console.log(`- Token Implementation: ${addresses.TokenImplementation}`);
    console.log(`- Bonding Curve Implementation: ${addresses.BondingCurve}`);
    console.log(`- Lock Contract: ${addresses.Lock}`);
    console.log(`- Virtual ETH: ${ethers.formatEther(initialSettings.virtualEth)} ETH`);
    console.log(`- Bonding Target: ${ethers.formatEther(initialSettings.bondingTarget)} ETH`);
    console.log(`- Min Contribution: ${ethers.formatEther(initialSettings.minContribution)} ETH`);
    console.log(`- Pool Fee: ${initialSettings.poolFee} (${initialSettings.poolFee/10000}%)`);
    console.log(`- Buy Fee: ${initialSettings.buyFee} (${initialSettings.buyFee/100}%)`);
    console.log(`- Sell Admin Fee: ${initialSettings.sellAdminFee} (${initialSettings.sellAdminFee/100}%)`);
    console.log(`- Sell Owner Fee: ${initialSettings.sellOwnerFee} (${initialSettings.sellOwnerFee/100}%)`);
    console.log(`- Graduate Fee: ${initialSettings.graduateFee} (${initialSettings.graduateFee/100}%)`);
    console.log(`- Fee To: ${initialSettings.feeTo}`);
    console.log(`- Position Manager: ${initialSettings.positionManager}`);
    console.log(`- WETH: ${initialSettings.weth}`);
    console.log(`- Creator Fee: ${initialSettings.creatorFee} (${initialSettings.creatorFee/100}%)`);
    console.log(`- Admin Fee: ${initialSettings.adminFee} (${initialSettings.adminFee/100}%)`);
    console.log(`- Admin Fee Enabled: ${initialSettings.isAdminFeeEnabled}`);
    console.log(`- Creator Fee Enabled: ${initialSettings.isCreatorFeeEnabled}`);

    // Call initialize function
    const tx = await factory.initialize(
      ethers.parseEther("0.0001"), // 0.0001 ETH deployment fee (matching your original)
      wallet.address,              // Owner
      addresses.TokenImplementation,
      addresses.BondingCurve,
      addresses.Lock,
      initialSettings
    );
    
    console.log(`\n📤 Transaction sent: ${tx.hash}`);
    console.log('⏳ Waiting for confirmation...');
    
    const receipt = await tx.wait();
    console.log(`✅ Factory initialized! Block: ${receipt.blockNumber}`);
    
    // Verify initialization
    const newOwner = await factory.owner();
    const deploymentFee = await factory.getDeploymentFee();
    
    console.log('\n🎉 Initialization Complete!');
    console.log(`✅ Factory Owner: ${newOwner}`);
    console.log(`✅ Deployment Fee: ${ethers.formatEther(deploymentFee)} ETH`);
    console.log(`✅ You are the owner: ${newOwner.toLowerCase() === wallet.address.toLowerCase()}`);
    
    console.log('\n📝 Ready for backend integration!');
    
  } catch (error) {
    console.error('❌ Initialization failed:', error.message);
    if (error.message.includes('.env')) {
      console.log('\n💡 Make sure to create a .env file in the backend directory with:');
      console.log('FACTORY_ADDRESS=0x8dC6856f34dD949Ab3D7B4141E3D86DC711bFB0F');
      console.log('BONDING_CURVE_ADDRESS=0x48e4aC21Af1781168497Aa58f780D9A780fB408a');
      console.log('LOCK_ADDRESS=0xF3A7c1282778AA89730089A9E7d25246fF88F3f0');
      console.log('TOKEN_IMPLEMENTATION_ADDRESS=0x3Fe4C492BDB603214B6b616ddADdA0ea2B773009');
      console.log('ADMIN_MNEMONIC=your twelve word mnemonic phrase here');
    }
    if (error.data) {
      console.error('Error data:', error.data);
    }
  }
}

initializeWorkingFactory(); 