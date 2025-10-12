# Vocabulary Learning MCP Server

This MCP (Model Context Protocol) server allows you to interact with your vocabulary learning system from any coding environment that supports MCP, such as Cursor, Claude Desktop, Codex, or Kiro.

## Features

- **Add Words**: Quickly add new vocabulary words with Chinese translations and phonetic symbols
- **Check Existence**: Verify if a word already exists in your vocabulary
- **Get Statistics**: View your vocabulary learning progress and statistics
- **Search Words**: Find words in your vocabulary system
- **List Recent**: See recently added words

## Setup

### 1. Install Dependencies

```bash
# Run the setup script
./setup-mcp.sh

# Or manually install
pip3 install -r requirements-mcp.txt
```

### 2. Configure Your MCP Client

#### For Kiro
Copy the configuration to your Kiro settings:

```bash
# Copy the MCP configuration
cp mcp-config.json .kiro/settings/mcp.json
```

#### For Claude Desktop
Add this to your Claude Desktop MCP configuration:

```json
{
  "mcpServers": {
    "vocabulary-learning": {
      "command": "python3",
      "args": ["/path/to/your/vocabulary-project/mcp-server.py"],
      "env": {
        "VOCABULARY_API_BASE": "http://localhost:8964/api",
        "CSV_FILE_PATH": "/path/to/your/vocabulary-project/data/wordlist.csv"
      }
    }
  }
}
```

#### For Cursor
Configure in your Cursor MCP settings with the same configuration.

#### For Codex
Add this to your `~/.codex/config.toml` file:

```toml
[mcp_servers.vocabulary-learning]
command = "python3"
args = ["/path/to/your/vocabulary-project/mcp-server.py"]

[mcp_servers.vocabulary-learning.env]
VOCABULARY_API_BASE = "http://localhost:8964/api"
CSV_FILE_PATH = "/path/to/your/vocabulary-project/data/wordlist.csv"
```

### 3. Start Your Vocabulary Server

Make sure your vocabulary learning server is running:

```bash
./start.sh
```

## Available Tools

### `add_vocabulary_word`
Add a new word to your vocabulary system.

**Parameters:**
- `word` (required): The English word or phrase
- `chinese` (required): The Chinese translation
- `phonetic` (optional): The phonetic transcription

**Example:**
```
Add the word "algorithm" with Chinese meaning "算法" and phonetic "/ˈælɡərɪðəm/"
```

### `check_word_exists`
Check if a word already exists in your vocabulary.

**Parameters:**
- `word` (required): The word to check

**Example:**
```
Check if the word "function" exists in my vocabulary
```

### `get_vocabulary_stats`
Get statistics about your vocabulary learning system.

**Example:**
```
Show me my vocabulary statistics
```

### `list_recent_words`
List recently added words.

**Parameters:**
- `limit` (optional): Number of words to return (default: 10)

**Example:**
```
Show me the last 5 words I added to my vocabulary
```

### `search_vocabulary`
Search for words in your vocabulary system.

**Parameters:**
- `query` (required): Search term (matches English, Chinese, or phonetic)

**Example:**
```
Search for words containing "data" in my vocabulary
```

## Usage Examples

Once configured, you can use natural language in your coding environment:

1. **Adding words while coding:**
   - "I just encountered the word 'recursion', add it to my vocabulary with Chinese meaning '递归'"
   - "Add 'asynchronous' meaning '异步的' with phonetic /eɪˈsɪŋkrənəs/"

2. **Checking existing words:**
   - "Does 'variable' exist in my vocabulary?"
   - "Check if I already have the word 'function'"

3. **Getting insights:**
   - "How many words do I have in my vocabulary?"
   - "Show me my vocabulary statistics"

4. **Finding words:**
   - "Search for words related to 'computer' in my vocabulary"
   - "Find all words containing '算法'"

## Fallback Mode

The MCP server automatically falls back to direct CSV file access if the vocabulary learning server is not running, ensuring you can always add and check words.

## Troubleshooting

### Server Not Running
If you get connection errors, make sure your vocabulary learning server is running:
```bash
./start.sh
```

### Permission Issues
Make sure the MCP server script is executable:
```bash
chmod +x mcp-server.py
```

### Python Dependencies
If you get import errors, install the required packages:
```bash
pip3 install -r requirements-mcp.txt
```

### Port Conflicts
If the default port (8964) is in use, update the `VOCABULARY_API_BASE` environment variable in your MCP configuration.

## Integration Tips

1. **While Reading Code**: When you encounter unfamiliar technical terms, quickly add them to your vocabulary
2. **During Code Reviews**: Add domain-specific terminology you learn
3. **Learning New Technologies**: Build your technical vocabulary as you explore new frameworks or languages
4. **Documentation Writing**: Ensure you understand and can translate technical terms

This MCP server bridges the gap between your coding workflow and vocabulary learning, making it seamless to build your technical English vocabulary while you work.