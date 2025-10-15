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
import re
import urllib.request
import urllib.error
import urllib.parse
from datetime import datetime
from typing import Any, Dict, List, Optional
from mcp.server import Server
from mcp.server.models import InitializationOptions
import mcp.server.stdio
import mcp.types as types

# Configuration
VOCABULARY_API_BASE = "http://localhost:8964/api"
CSV_FILE_PATH = "./data/wordlist.csv"

# Initialize the MCP server
server = Server("vocabulary-learning")

def get_api_url(endpoint: str) -> str:
    """Get full API URL for an endpoint"""
    return f"{VOCABULARY_API_BASE}/{endpoint.lstrip('/')}"

def api_request(method: str, endpoint: str, payload: Optional[Dict[str, Any]] = None, timeout: int = 10):
    """Perform an HTTP request to the vocabulary API using standard library"""
    data_bytes = None
    headers = {"Accept": "application/json"}
    if payload is not None:
        data_bytes = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
    
    request = urllib.request.Request(
        get_api_url(endpoint),
        data=data_bytes,
        headers=headers,
        method=method.upper(),
    )
    
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            status = getattr(response, "status", None) or response.getcode()
            body = response.read()
            content = body.decode("utf-8") if body else ""
            try:
                json_payload = json.loads(content) if content else None
            except json.JSONDecodeError:
                json_payload = None
            return status, json_payload
    except urllib.error.HTTPError as http_error:
        status = http_error.code
        try:
            body = http_error.read()
            content = body.decode("utf-8") if body else ""
            json_payload = json.loads(content) if content else None
        except Exception:
            json_payload = None
        return status, json_payload
    except urllib.error.URLError as url_error:
        raise ConnectionError(str(url_error)) from url_error

def check_server_health() -> bool:
    """Check if the vocabulary learning server is running"""
    try:
        status, payload = api_request("GET", "/words", timeout=5)
        if status != 200:
            return False
        if isinstance(payload, dict):
            success = payload.get("success")
            data = payload.get("data")
            return (success is True) and isinstance(data, list)
        return isinstance(payload, list)
    except:
        return False

def extract_words(payload: Any) -> List[Dict[str, Any]]:
    """Normalize words payload from API or CSV fallback"""
    if isinstance(payload, list):
        return [word for word in payload if isinstance(word, dict)]
    if isinstance(payload, dict):
        for key in ("data", "words"):
            value = payload.get(key)
            if isinstance(value, list):
                return [word for word in value if isinstance(word, dict)]
    return []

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

WORD_PATTERN = re.compile(r"^[A-Za-z][A-Za-z\s\-']*(\s*\([^\)]+\))?$")

def validate_word_fields(word: str, chinese: str, phonetic: str) -> Optional[str]:
    """Validate MCP word constraints"""
    if not word or not isinstance(word, str) or not word.strip():
        return "English word is required"
    if not WORD_PATTERN.fullmatch(word.strip()):
        return "English word must contain letters (with optional spaces, hyphens, apostrophes, or a parenthesized symbol)"
    if not chinese or not isinstance(chinese, str) or not chinese.strip():
        return "Chinese translation is required"
    if phonetic is None or not str(phonetic).strip():
        return "Phonetic transcription is required"
    return None

def update_csv_word(original_word: str, *, word: Optional[str] = None, chinese: Optional[str] = None, phonetic: Optional[str] = None) -> Dict[str, str]:
    """Update a word in the CSV fallback store"""
    if not os.path.exists(CSV_FILE_PATH):
        raise FileNotFoundError("词汇不存在")

    try:
        updated = None
        with open(CSV_FILE_PATH, 'r', encoding='utf-8', newline='') as file:
            reader = csv.DictReader(file)
            rows = list(reader)

        if not rows:
            raise FileNotFoundError("词汇不存在")

        target_index = None
        for idx, row in enumerate(rows):
            if row.get('word', '').lower() == original_word.lower():
                target_index = idx
                break

        if target_index is None:
            raise FileNotFoundError("词汇不存在")

        current_row = rows[target_index]
        new_word = (word if word is not None else current_row.get('word', '')).strip()
        new_chinese = (chinese if chinese is not None else current_row.get('chinese', '')).strip()
        new_phonetic = (phonetic if phonetic is not None else current_row.get('phonetic', '')).strip()

        if not new_word:
            raise ValueError("更新后的单词不能为空")
        if not new_chinese:
            raise ValueError("中文释义不能为空")

        for idx, row in enumerate(rows):
            if idx == target_index:
                continue
            if row.get('word', '').lower() == new_word.lower():
                raise ValueError("该词汇已存在")

        updated = {
            'word': new_word,
            'chinese': new_chinese,
            'phonetic': new_phonetic
        }
        rows[target_index] = updated

        with open(CSV_FILE_PATH, 'w', encoding='utf-8', newline='') as file:
            writer = csv.DictWriter(file, fieldnames=['word', 'chinese', 'phonetic'])
            writer.writeheader()
            writer.writerows(rows)

        return updated
    except FileNotFoundError:
        raise
    except ValueError:
        raise
    except Exception as e:
        print(f"Error updating CSV word: {e}", file=sys.stderr)
        raise RuntimeError("更新词汇失败") from e

def delete_csv_word(word: str) -> bool:
    """Delete a word from the CSV fallback store"""
    if not os.path.exists(CSV_FILE_PATH):
        return False

    try:
        with open(CSV_FILE_PATH, 'r', encoding='utf-8', newline='') as file:
            reader = csv.DictReader(file)
            rows = list(reader)

        initial_len = len(rows)
        rows = [row for row in rows if row.get('word', '').lower() != word.lower()]

        if len(rows) == initial_len:
            return False

        with open(CSV_FILE_PATH, 'w', encoding='utf-8', newline='') as file:
            writer = csv.DictWriter(file, fieldnames=['word', 'chinese', 'phonetic'])
            writer.writeheader()
            writer.writerows(rows)

        return True
    except Exception as e:
        print(f"Error deleting CSV word: {e}", file=sys.stderr)
        raise RuntimeError("删除词汇失败") from e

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
            name="update_vocabulary_word",
            description="Update an existing word in the vocabulary learning system",
            inputSchema={
                "type": "object",
                "properties": {
                    "original_word": {
                        "type": "string",
                        "description": "The existing word to update"
                    },
                    "word": {
                        "type": "string",
                        "description": "New English word (optional)"
                    },
                    "chinese": {
                        "type": "string",
                        "description": "New Chinese meaning (optional)"
                    },
                    "phonetic": {
                        "type": "string",
                        "description": "New phonetic transcription (optional)"
                    }
                },
                "required": ["original_word"]
            }
        ),
        types.Tool(
            name="delete_vocabulary_word",
            description="Delete a word from the vocabulary learning system",
            inputSchema={
                "type": "object",
                "properties": {
                    "word": {
                        "type": "string",
                        "description": "The word to delete"
                    }
                },
                "required": ["word"]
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
        word = arguments.get("word", "")
        chinese = arguments.get("chinese", "")
        phonetic = arguments.get("phonetic", "")

        validation_error = validate_word_fields(str(word), str(chinese), str(phonetic))
        if validation_error:
            return [types.TextContent(
                type="text",
                text=f"❌ Error: {validation_error}"
            )]

        word = str(word).strip()
        chinese = str(chinese).strip()
        phonetic = str(phonetic).strip()
        
        # Try API first, fallback to CSV
        success = False
        method_used = ""
        
        if check_server_health():
            try:
                status, _ = api_request(
                    "POST",
                    "/words",
                    {"word": word, "chinese": chinese, "phonetic": phonetic},
                    timeout=10,
                )
                if status == 201:
                    success = True
                    method_used = "API"
                elif status == 409:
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
    
    elif name == "update_vocabulary_word":
        original_word = arguments.get("original_word", "").strip()
        if not original_word:
            return [types.TextContent(
                type="text",
                text="❌ Error: 'original_word' parameter is required"
            )]

        required_fields = ("word", "chinese", "phonetic")
        missing_fields = [field for field in required_fields if field not in arguments]
        if missing_fields:
            return [types.TextContent(
                type="text",
                text="❌ Error: Update must include word, chinese, and phonetic fields"
            )]

        updates_payload: Dict[str, Any] = {
            "word": str(arguments.get("word", "")).strip(),
            "chinese": str(arguments.get("chinese", "")).strip(),
            "phonetic": str(arguments.get("phonetic", "")).strip(),
        }

        validation_error = validate_word_fields(
            updates_payload["word"],
            updates_payload["chinese"],
            updates_payload["phonetic"],
        )
        if validation_error:
            return [types.TextContent(
                type="text",
                text=f"❌ Error: {validation_error}"
            )]

        success = False
        method_used = ""
        updated_data: Optional[Dict[str, Any]] = None

        if check_server_health():
            try:
                encoded_word = urllib.parse.quote(original_word, safe='')
                status, payload = api_request(
                    "PUT",
                    f"/words/{encoded_word}",
                    updates_payload,
                    timeout=10,
                )
                if status == 200:
                    success = True
                    method_used = "API"
                    if isinstance(payload, dict):
                        updated_data = payload.get("data")
                elif status == 404:
                    return [types.TextContent(
                        type="text",
                        text=f"❌ Word '{original_word}' not found in vocabulary system"
                    )]
                elif status == 409:
                    return [types.TextContent(
                        type="text",
                        text=f"⚠️ Word '{updates_payload.get('word', original_word)}' already exists"
                    )]
                elif status == 400:
                    message = ""
                    if isinstance(payload, dict):
                        message = payload.get("message") or payload.get("error") or ""
                    return [types.TextContent(
                        type="text",
                        text=f"❌ Invalid update request: {message or 'Check provided fields'}"
                    )]
            except Exception as e:
                print(f"API update failed: {e}", file=sys.stderr)

        if not success:
            try:
                updated_data = update_csv_word(original_word, **updates_payload)
                success = True
                method_used = "CSV"
            except FileNotFoundError:
                return [types.TextContent(
                    type="text",
                    text=f"❌ Word '{original_word}' not found in vocabulary system"
                )]
            except ValueError as value_error:
                return [types.TextContent(
                    type="text",
                    text=f"❌ Cannot update word: {value_error}"
                )]
            except Exception as e:
                print(f"CSV update failed: {e}", file=sys.stderr)

        if success:
            if not updated_data:
                # Fallback to merge existing data
                existing_words = read_csv_words()
                updated_data = next(
                    (w for w in existing_words if w['word'].lower() == updates_payload.get('word', original_word).lower()),
                    {
                        'word': updates_payload.get('word', original_word),
                        'chinese': updates_payload.get('chinese', ''),
                        'phonetic': updates_payload.get('phonetic', '')
                    }
                )
            phonetic_display = f" [{updated_data.get('phonetic', '')}]" if updated_data.get('phonetic') else ""
            return [types.TextContent(
                type="text",
                text=f"✅ Successfully updated word via {method_used}:\n"
                     f"📝 {updated_data.get('word', original_word)}{phonetic_display} → {updated_data.get('chinese', '')}"
            )]

        return [types.TextContent(
            type="text",
            text="❌ Failed to update word in vocabulary system"
        )]

    elif name == "delete_vocabulary_word":
        word = arguments.get("word", "").strip()
        
        if not word:
            return [types.TextContent(
                type="text",
                text="❌ Error: 'word' parameter is required"
            )]

        success = False
        method_used = ""

        if check_server_health():
            try:
                encoded_word = urllib.parse.quote(word, safe='')
                status, _ = api_request(
                    "DELETE",
                    f"/words/{encoded_word}",
                    timeout=10,
                )
                if status == 200:
                    success = True
                    method_used = "API"
                elif status == 404:
                    return [types.TextContent(
                        type="text",
                        text=f"❌ Word '{word}' not found in vocabulary system"
                    )]
            except Exception as e:
                print(f"API delete failed: {e}", file=sys.stderr)

        if not success:
            try:
                deleted = delete_csv_word(word)
                if deleted:
                    success = True
                    method_used = "CSV"
                else:
                    return [types.TextContent(
                        type="text",
                        text=f"❌ Word '{word}' not found in vocabulary system"
                    )]
            except Exception as e:
                print(f"CSV delete failed: {e}", file=sys.stderr)
                return [types.TextContent(
                    type="text",
                    text=f"❌ Failed to delete word: {e}"
                )]

        if success:
            return [types.TextContent(
                type="text",
                text=f"🗑️ Successfully deleted '{word}' via {method_used}"
            )]

        return [types.TextContent(
            type="text",
            text="❌ Failed to delete word from vocabulary system"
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
                status, payload = api_request("GET", "/words", timeout=10)
                if status == 200:
                    words = extract_words(payload)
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
                status, payload = api_request("GET", "/words", timeout=10)
                if status == 200:
                    words = extract_words(payload)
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
        limit_raw = arguments.get("limit", 10)
        try:
            limit = int(limit_raw)
        except (TypeError, ValueError):
            limit = 10
        if limit <= 0:
            limit = 10
        
        # Try API first, fallback to CSV
        words = []
        
        if check_server_health():
            try:
                status, payload = api_request("GET", "/words", timeout=10)
                if status == 200:
                    words = extract_words(payload)
            except Exception as e:
                print(f"API call failed: {e}", file=sys.stderr)
        
        # Fallback to CSV
        if not words:
            words = read_csv_words()
        
        # Get recent words (last N words)
        recent_words = words[-limit:] if words else []
        recent_words = list(reversed(recent_words))  # Show most recent first
        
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
                status, payload = api_request("GET", "/words", timeout=10)
                if status == 200:
                    words = extract_words(payload)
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
