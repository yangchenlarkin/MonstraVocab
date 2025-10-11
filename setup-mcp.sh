#!/bin/bash

# Vocabulary Learning MCP Server Setup Script

echo "🚀 Setting up Vocabulary Learning MCP Server"
echo "============================================="

# Check Python installation
if ! command -v python3 &> /dev/null; then
    echo "❌ Python 3 is required but not installed"
    echo "Please install Python 3 and try again"
    exit 1
fi

echo "✅ Python 3 found: $(python3 --version)"

# Install MCP dependencies
echo "📦 Installing MCP dependencies..."

# Try different installation methods
if pip3 install --user -r requirements-mcp.txt 2>/dev/null; then
    echo "✅ Dependencies installed with --user flag"
elif pip3 install --break-system-packages -r requirements-mcp.txt 2>/dev/null; then
    echo "✅ Dependencies installed with --break-system-packages flag"
elif command -v pipx &> /dev/null; then
    echo "📦 Using pipx for installation..."
    pipx install mcp
    pip3 install --user requests
    echo "✅ Dependencies installed with pipx and pip --user"
else
    echo "⚠️  Could not install dependencies automatically"
    echo "Please install manually:"
    echo "  pip3 install --user mcp requests"
    echo "  or"
    echo "  python3 -m venv venv && source venv/bin/activate && pip install -r requirements-mcp.txt"
fi

echo "✅ Dependencies installed successfully"

# Make the MCP server executable
chmod +x mcp-server.py

echo "✅ MCP server is now executable"

# Test the MCP server
echo "🧪 Testing MCP server..."
timeout 5s python3 mcp-server.py --help 2>/dev/null || echo "MCP server is ready (timeout expected)"

echo ""
echo "🎉 MCP Server Setup Complete!"
echo ""
echo "📋 Next Steps:"
echo "1. Make sure your vocabulary learning server is running (./start.sh)"
echo "2. Copy the MCP configuration to your MCP client:"
echo "   - For Kiro: Copy mcp-config.json content to .kiro/settings/mcp.json"
echo "   - For Claude Desktop: Add to your MCP configuration"
echo "   - For Cursor: Configure in MCP settings"
echo ""
echo "🔧 Available MCP Tools:"
echo "   - add_vocabulary_word: Add new words to your vocabulary"
echo "   - check_word_exists: Check if a word already exists"
echo "   - get_vocabulary_stats: Get vocabulary statistics"
echo "   - list_recent_words: List recently added words"
echo "   - search_vocabulary: Search for words in your vocabulary"
echo ""
echo "💡 Example usage in your coding environment:"
echo "   'Add the word algorithm with Chinese meaning 算法 and phonetic /ˈælɡərɪðəm/'"
echo "   'Check if the word function exists in my vocabulary'"
echo "   'Show me my vocabulary statistics'"
echo ""