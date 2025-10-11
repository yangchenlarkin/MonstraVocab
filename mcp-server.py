#!/usr/bin/env python3
"""
Vocabulary Learning MCP Server

This MCP server provides tools to interact with the vocabulary learning system,
allowing you to add words from any coding environment that supports MCP.

Usage:
- Add words with phonetic symbols
- Check if words exist
- Get word statistics
- List recent words
"""

import asyncio
import json
import sys
import os
import csv
import requests
from datetime import datetime
from typing import Any, Dict, List, Optional
from mcp.server import Server
from mcp.server.models import InitializationOptions
import mcp.server.stdio
import mcp.types as types

# Configuration
VOCABULARY_API_BASE = "http://localhost:3000/api"
CSV_FILE_PATH = "./data/wordlist.csv"

# Initialize the MCP server
server = Server("vocabulary-learning")

def get_api_url(endpoint: str) -> str:
    """Get full API URL for an endpoint"""
    return f"{VOCABULARY_API_BASE}/{endpoint.lstrip('/')}"

def check_server_health() -> bool:
    """Check if the vocabulary learning server is running"""
    try:
        response = requests.get(get_api_url("/words"), timeout=5)
        return response.status_code == 200
    except:
        return False

def read_csv_words() -> List[Dict[str, str]]:
    """Read words directly from CSV file as fallback"""
    words = []
    if os.path.exists(CSV_FILE_PATH):
        try:
            with open(CSV_FILE_PATH, 'r', encoding='utf-8') as file:
                reader = csv.DictReader(file)
                for row in reader:
                    words.append({
                        'word': row.get('word', ''),
                        'chinese': row.get('chinese', ''),
                        'phonetic': row.get('phonetic', '')
                    })
        except Exception as e:
            print(f"Error reading CSV: {e}", file=sys.stderr)
    return words

def write_csv_word(word: str, chinese: str, phonetic: str = "") -> bool:
    """Write word directly to CSV file as fallback"""
    try:
        # Check if file exists and has headers
        file_exists = os.path.exists(CSV_FILE_PATH)
        
        # Ensure directory exists
        os.makedirs(os.path.dirname(CSV_FILE_PATH), exist_ok=True)
        
        with open(CSV_FILE_PATH, 'a', encoding='utf-8', newline='') as file:
            writer = csv.writer(file)
            
            # Write header if file is new
            if not file_exists or os.path.getsize(CSV_FILE_PATH) == 0:
                writer.writerow(['word', 'chinese', 'phonetic'])
            
            writer.writerow([word, chinese, phonetic])
        
        return True
    except Exception as e:
        print(f"Error writing to CSV: {e}", file=sys.stderr)
        return False

@server.list_tools()
async def handle_list_tools() -> List[types.Tool]:
    """List available tools"""
    return [
        types.Tool(
            name="add_vocabulary_word",
            description="Add a new word to the vocabulary learning system",
            inputSchema={
                "type": "object",
                "properties": {
                    "word": {
                        "type": "string",
                        "description": "The English word or phrase to add"
                    },
                    "chinese": {
                        "type": "string", 
                        "description": "The Chinese translation/meaning"
                    },
                    "phonetic": {
                        "type": "string",
                        "description": "The phonetic transcription (optional)",
                        "default": ""
                    }
                },
                "required": ["word", "chinese"]
            }
        ),
        types.Tool(
            name="check_word_exists",
            description="Check if a word already exists in the vocabulary system",
            inputSchema={
                "type": "object",
                "properties": {
                    "word": {
                        "type": "string",
                        "description": "The word to check"
                    }
                },
                "required": ["word"]
            }
        ),
        types.Tool(
            name="get_vocabulary_stats",
            description="Get statistics about the vocabulary learning system",
            inputSchema={
                "type": "object",
                "properties": {},
                "required": []
            }
        ),
        types.Tool(
            name="list_recent_words",
            description="List recently added words",
            inputSchema={
                "type": "object",
                "properties": {
                    "limit": {
                        "type": "integer",
                        "description": "Number of recent words to return (default: 10)",
                        "default": 10
                    }
                },
                "required": []
            }
        ),
        types.Tool(
            name="search_vocabulary",
            description="Search for words in the vocabulary system",
            inputSchema={
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Search term (can match English word, Chinese meaning, or phonetic)"
                    }
                },
                "required": ["query"]
            }
        )
    ]

@server.call_tool()
async def handle_call_tool(name: str, arguments: Dict[str, Any]) -> List[types.TextContent]:
    """Handle tool calls"""
    
    if name == "add_vocabulary_word":
        word = arguments.get("word", "").strip()
        chinese = arguments.get("chinese", "").strip()
        phonetic = arguments.get("phonetic", "").strip()
        
        if not word or not chinese:
            return [types.TextContent(
                type="text",
                text="❌ Error: Both 'word' and 'chinese' are required"
            )]
        
        # Try API first, fallback to CSV
        success = False
        method_used = ""
        
        if check_server_health():
            try:
                response = requests.post(
                    get_api_url("/words"),
                    json={"word": word, "chinese": chinese, "phonetic": phonetic},
                    timeout=10
                )
                if response.status_code == 201:
                    success = True
                    method_used = "API"
                elif response.status_code == 409:
                    return [types.TextContent(
                        type="text",
                        text=f"⚠️ Word '{word}' already exists in the vocabulary system"
                    )]
            except Exception as e:
                print(f"API call failed: {e}", file=sys.stderr)
        
        # Fallback to CSV
        if not success:
            # Check if word exists in CSV first
            existing_words = read_csv_words()
            if any(w['word'].lower() == word.lower() for w in existing_words):
                return [types.TextContent(
                    type="text",
                    text=f"⚠️ Word '{word}' already exists in the vocabulary system"
                )]
            
            success = write_csv_word(word, chinese, phonetic)
            method_used = "CSV"
        
        if success:
            phonetic_display = f" [{phonetic}]" if phonetic else ""
            return [types.TextContent(
                type="text",
                text=f"✅ Successfully added word via {method_used}:\n"
                     f"📝 {word}{phonetic_display} → {chinese}"
            )]
        else:
            return [types.TextContent(
                type="text",
                text="❌ Failed to add word to vocabulary system"
            )]
    
    elif name == "check_word_exists":
        word = arguments.get("word", "").strip()
        
        if not word:
            return [types.TextContent(
                type="text",
                text="❌ Error: 'word' parameter is required"
            )]
        
        # Try API first, fallback to CSV
        exists = False
        word_data = None
        
        if check_server_health():
            try:
                response = requests.get(get_api_url("/words"), timeout=10)
                if response.status_code == 200:
                    words = response.json()
                    word_data = next((w for w in words if w['word'].lower() == word.lower()), None)
                    exists = word_data is not None
            except Exception as e:
                print(f"API call failed: {e}", file=sys.stderr)
        
        # Fallback to CSV
        if not exists:
            csv_words = read_csv_words()
            word_data = next((w for w in csv_words if w['word'].lower() == word.lower()), None)
            exists = word_data is not None
        
        if exists and word_data:
            phonetic_display = f" [{word_data.get('phonetic', '')}]" if word_data.get('phonetic') else ""
            return [types.TextContent(
                type="text",
                text=f"✅ Word exists: {word_data['word']}{phonetic_display} → {word_data['chinese']}"
            )]
        else:
            return [types.TextContent(
                type="text",
                text=f"❌ Word '{word}' not found in vocabulary system"
            )]
    
    elif name == "get_vocabulary_stats":
        # Try API first, fallback to CSV
        stats = {}
        
        if check_server_health():
            try:
                response = requests.get(get_api_url("/words"), timeout=10)
                if response.status_code == 200:
                    words = response.json()
                    stats['total_words'] = len(words)
                    stats['words_with_phonetic'] = len([w for w in words if w.get('phonetic')])
                    stats['source'] = 'API'
            except Exception as e:
                print(f"API call failed: {e}", file=sys.stderr)
        
        # Fallback to CSV
        if not stats:
            csv_words = read_csv_words()
            stats['total_words'] = len(csv_words)
            stats['words_with_phonetic'] = len([w for w in csv_words if w.get('phonetic')])
            stats['source'] = 'CSV'
        
        return [types.TextContent(
            type="text",
            text=f"📊 Vocabulary Statistics (via {stats.get('source', 'Unknown')}):\n"
                 f"📚 Total words: {stats.get('total_words', 0)}\n"
                 f"🔊 Words with phonetic: {stats.get('words_with_phonetic', 0)}\n"
                 f"📈 Coverage: {stats.get('words_with_phonetic', 0) / max(stats.get('total_words', 1), 1) * 100:.1f}%"
        )]
    
    elif name == "list_recent_words":
        limit = arguments.get("limit", 10)
        
        # Try API first, fallback to CSV
        words = []
        
        if check_server_health():
            try:
                response = requests.get(get_api_url("/words"), timeout=10)
                if response.status_code == 200:
                    words = response.json()
            except Exception as e:
                print(f"API call failed: {e}", file=sys.stderr)
        
        # Fallback to CSV
        if not words:
            words = read_csv_words()
        
        # Get recent words (last N words)
        recent_words = words[-limit:] if words else []
        recent_words.reverse()  # Show most recent first
        
        if not recent_words:
            return [types.TextContent(
                type="text",
                text="📚 No words found in vocabulary system"
            )]
        
        word_list = []
        for i, word in enumerate(recent_words, 1):
            phonetic_display = f" [{word.get('phonetic', '')}]" if word.get('phonetic') else ""
            word_list.append(f"{i}. {word['word']}{phonetic_display} → {word['chinese']}")
        
        return [types.TextContent(
            type="text",
            text=f"📚 Recent {len(recent_words)} words:\n" + "\n".join(word_list)
        )]
    
    elif name == "search_vocabulary":
        query = arguments.get("query", "").strip().lower()
        
        if not query:
            return [types.TextContent(
                type="text",
                text="❌ Error: 'query' parameter is required"
            )]
        
        # Try API first, fallback to CSV
        words = []
        
        if check_server_health():
            try:
                response = requests.get(get_api_url("/words"), timeout=10)
                if response.status_code == 200:
                    words = response.json()
            except Exception as e:
                print(f"API call failed: {e}", file=sys.stderr)
        
        # Fallback to CSV
        if not words:
            words = read_csv_words()
        
        # Search in word, chinese, and phonetic fields
        matching_words = []
        for word in words:
            if (query in word.get('word', '').lower() or 
                query in word.get('chinese', '').lower() or 
                query in word.get('phonetic', '').lower()):
                matching_words.append(word)
        
        if not matching_words:
            return [types.TextContent(
                type="text",
                text=f"🔍 No words found matching '{query}'"
            )]
        
        word_list = []
        for i, word in enumerate(matching_words[:20], 1):  # Limit to 20 results
            phonetic_display = f" [{word.get('phonetic', '')}]" if word.get('phonetic') else ""
            word_list.append(f"{i}. {word['word']}{phonetic_display} → {word['chinese']}")
        
        result_text = f"🔍 Found {len(matching_words)} words matching '{query}'"
        if len(matching_words) > 20:
            result_text += f" (showing first 20)"
        result_text += ":\n" + "\n".join(word_list)
        
        return [types.TextContent(
            type="text",
            text=result_text
        )]
    
    else:
        return [types.TextContent(
            type="text",
            text=f"❌ Unknown tool: {name}"
        )]

async def main():
    """Main entry point for the MCP server"""
    # Use stdin/stdout for communication
    async with mcp.server.stdio.stdio_server() as (read_stream, write_stream):
        await server.run(
            read_stream,
            write_stream,
            InitializationOptions(
                server_name="vocabulary-learning",
                server_version="1.0.0",
                capabilities=types.ServerCapabilities(
                    tools=types.ToolsCapability(listChanged=True),
                ),
            ),
        )

if __name__ == "__main__":
    asyncio.run(main())