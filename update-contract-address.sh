#!/bin/bash

# Usage: ./update-contract-address.sh NEW_ADDRESS
# Example: ./update-contract-address.sh 0x1234567890abcdef...

if [ -z "$1" ]; then
  echo "❌ Error: Please provide new contract address"
  echo "Usage: ./update-contract-address.sh 0x..."
  exit 1
fi

NEW_ADDRESS="$1"
OLD_ADDRESS="0x5c7afef58c864fCAd457C019f3C82867fB867aEe"

echo "🔄 Updating contract address from $OLD_ADDRESS to $NEW_ADDRESS"

# Update withdraw-from-pool.tsx
sed -i '' "s/$OLD_ADDRESS/$NEW_ADDRESS/g" ./src/app/transaction/withdraw-from-pool.tsx
echo "✅ Updated withdraw-from-pool.tsx"

# Update page.tsx
sed -i '' "s/$OLD_ADDRESS/$NEW_ADDRESS/g" ./src/app/transaction/page.tsx
echo "✅ Updated page.tsx"

echo ""
echo "🎉 All files updated with new contract address!"
echo "🔗 New contract: $NEW_ADDRESS"
echo ""
echo "Next steps:"
echo "1. Go to http://localhost:3000/transaction"
echo "2. Make a small test deposit (0.001 ETH)"  
echo "3. Find commitment hash on BaseScan"
echo "4. Test withdrawal - it will work now! ✅"
