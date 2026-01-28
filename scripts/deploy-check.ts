// scripts/deploy-check.ts
// Pre-deployment validation script

import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config();

interface CheckResult {
  name: string;
  status: 'pass' | 'fail' | 'warn';
  message: string;
}

const checks: CheckResult[] = [];

function addCheck(name: string, status: 'pass' | 'fail' | 'warn', message: string) {
  checks.push({ name, status, message });
}

async function runDeploymentChecks() {
  console.log('🔍 Running pre-deployment checks...\n');

  // Environment Variables Check
  const requiredEnvVars = [
    'DATABASE_URL',
    'VERIFY_TOKEN',
    'WA_ACCESS_TOKEN',
    'WA_PHONE_NUMBER_ID'
  ];

  requiredEnvVars.forEach(envVar => {
    if (process.env[envVar]) {
      addCheck(`Environment Variable: ${envVar}`, 'pass', 'Set correctly');
    } else {
      addCheck(`Environment Variable: ${envVar}`, 'fail', 'Missing or empty');
    }
  });

  // Database Connection Check
  try {
    const prisma = new PrismaClient();
    await prisma.$connect();
    addCheck('Database Connection', 'pass', 'Successfully connected to database');
    await prisma.$disconnect();
  } catch (error) {
    addCheck('Database Connection', 'fail', `Failed to connect: ${error}`);
  }

  // WhatsApp Token Format Check
  const waToken = process.env.WA_ACCESS_TOKEN;
  if (waToken) {
    if (waToken.startsWith('EAA') && waToken.length > 100) {
      addCheck('WhatsApp Token Format', 'pass', 'Token format appears correct');
    } else {
      addCheck('WhatsApp Token Format', 'warn', 'Token format may be incorrect (should start with EAA and be long)');
    }
  }

  // Phone Number ID Format Check
  const phoneId = process.env.WA_PHONE_NUMBER_ID;
  if (phoneId) {
    if (/^\d{15}$/.test(phoneId)) {
      addCheck('Phone Number ID Format', 'pass', 'Phone Number ID format appears correct');
    } else {
      addCheck('Phone Number ID Format', 'warn', 'Phone Number ID should be a 15-digit number');
    }
  }

  // Node.js Version Check
  const nodeVersion = process.version;
  const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0]);
  if (majorVersion >= 18) {
    addCheck('Node.js Version', 'pass', `Node.js ${nodeVersion} is supported`);
  } else {
    addCheck('Node.js Version', 'fail', `Node.js ${nodeVersion} is not supported. Requires 18+`);
  }

  // Timezone Check
  const timezone = process.env.TZ;
  if (timezone === 'Asia/Kathmandu') {
    addCheck('Timezone Configuration', 'pass', 'Timezone set to Asia/Kathmandu');
  } else if (timezone) {
    addCheck('Timezone Configuration', 'warn', `Timezone set to ${timezone} (recommended: Asia/Kathmandu)`);
  } else {
    addCheck('Timezone Configuration', 'warn', 'Timezone not set (recommended: Asia/Kathmandu)');
  }

  // Print Results
  console.log('📋 Deployment Check Results:\n');
  
  let passCount = 0;
  let warnCount = 0;
  let failCount = 0;

  checks.forEach(check => {
    const icon = check.status === 'pass' ? '✅' : check.status === 'warn' ? '⚠️' : '❌';
    console.log(`${icon} ${check.name}: ${check.message}`);
    
    if (check.status === 'pass') passCount++;
    else if (check.status === 'warn') warnCount++;
    else failCount++;
  });

  console.log('\n📊 Summary:');
  console.log(`✅ Passed: ${passCount}`);
  console.log(`⚠️  Warnings: ${warnCount}`);
  console.log(`❌ Failed: ${failCount}`);

  if (failCount > 0) {
    console.log('\n🚨 Deployment not recommended. Please fix the failed checks above.');
    process.exit(1);
  } else if (warnCount > 0) {
    console.log('\n⚠️  Deployment possible but with warnings. Consider addressing them.');
  } else {
    console.log('\n🎉 All checks passed! Ready for deployment.');
  }

  console.log('\n📚 Next Steps:');
  console.log('1. Deploy to your chosen platform');
  console.log('2. Configure WhatsApp webhook URL');
  console.log('3. Run database migrations: npx prisma migrate deploy');
  console.log('4. Load pilot data: npm run setup');
  console.log('5. Test webhook: curl https://your-domain.com/health');
}

// Run checks if this file is executed directly
if (require.main === module) {
  runDeploymentChecks()
    .then(() => {
      console.log('\n✅ Deployment checks completed!');
    })
    .catch((error) => {
      console.error('❌ Deployment checks failed:', error);
      process.exit(1);
    });
}

export { runDeploymentChecks };