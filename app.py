import os
import requests
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request
from bs4 import BeautifulSoup
import re
from datetime import datetime

app = Flask(__name__)

# In-memory cache for release notes
FEED_CACHE = {
    'data': [],
    'last_updated': None
}

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
ATOM_NS = {'atom': 'http://www.w3.org/2005/Atom'}

def clean_text_for_tweet(html_content):
    """Extract and format plain text from HTML for tweeting."""
    if not html_content:
        return ""
    
    # Use BeautifulSoup to parse HTML
    soup = BeautifulSoup(html_content, 'html.parser')
    
    # Replace common elements for better text formatting
    for code in soup.find_all('code'):
        # Add backticks around inline code
        code.replace_with(f"`{code.get_text()}`")
        
    for a in soup.find_all('a'):
        # Just keep link text
        a.replace_with(a.get_text())
        
    text = soup.get_text(separator=' ')
    # Normalize whitespaces
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def parse_release_notes():
    """Fetches and parses the Atom feed, splitting daily entries into individual updates."""
    try:
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
    except Exception as e:
        print(f"Error fetching feed: {e}")
        # If fetch fails but we have cached data, return the cache
        if FEED_CACHE['data']:
            return FEED_CACHE['data'], True
        raise e

    try:
        root = ET.fromstring(response.content)
    except Exception as e:
        print(f"Error parsing XML: {e}")
        if FEED_CACHE['data']:
            return FEED_CACHE['data'], True
        raise e

    updates = []
    
    for entry in root.findall('atom:entry', ATOM_NS):
        # Extract metadata
        entry_title = entry.find('atom:title', ATOM_NS)
        date_str = entry_title.text.strip() if entry_title is not None else "Unknown Date"
        
        updated_tag = entry.find('atom:updated', ATOM_NS)
        updated_iso = updated_tag.text.strip() if updated_tag is not None else datetime.now().isoformat()
        
        link_tag = entry.find('atom:link[@rel="alternate"]', ATOM_NS)
        if link_tag is None:
            link_tag = entry.find('atom:link', ATOM_NS)
        link_href = link_tag.attrib.get('href', '') if link_tag is not None else 'https://cloud.google.com/bigquery/docs/release-notes'
        
        content_tag = entry.find('atom:content', ATOM_NS)
        content_html = content_tag.text if content_tag is not None else ""
        
        if not content_html:
            continue
            
        # Parse the HTML content to extract individual updates
        soup = BeautifulSoup(content_html, 'html.parser')
        
        current_type = None
        current_elements = []
        entry_item_count = 0
        
        def save_current_update(u_type, u_elements):
            nonlocal entry_item_count
            if not u_elements:
                return
            
            # Reconstruct HTML for this specific update
            update_html = "".join(str(el) for el in u_elements)
            # Get plain text version
            update_text = clean_text_for_tweet(update_html)
            
            # Generate a unique ID based on date and index to reference in UI
            uid = f"{date_str.replace(' ', '_').replace(',', '')}_{entry_item_count}"
            entry_item_count += 1
            
            updates.append({
                'id': uid,
                'date': date_str,
                'timestamp': updated_iso,
                'type': u_type or "Update",
                'content_html': update_html,
                'content_text': update_text,
                'link': link_href
            })

        for child in soup.children:
            if child.name == 'h3':
                # Save previous update block before starting a new one
                save_current_update(current_type, current_elements)
                
                # Start new block
                current_type = child.get_text().strip()
                current_elements = []
            elif child.name is not None:
                current_elements.append(child)
            elif isinstance(child, str) and child.strip():
                current_elements.append(child)
                
        # Save last remaining block
        save_current_update(current_type, current_elements)
        
        # Fallback: if no <h3> tags were found in the entry
        if entry_item_count == 0 and content_html.strip():
            # Treat whole content as a single update
            update_text = clean_text_for_tweet(content_html)
            uid = f"{date_str.replace(' ', '_').replace(',', '')}_0"
            updates.append({
                'id': uid,
                'date': date_str,
                'timestamp': updated_iso,
                'type': "Update",
                'content_html': content_html,
                'content_text': update_text,
                'link': link_href
            })

    # Update in-memory cache
    FEED_CACHE['data'] = updates
    FEED_CACHE['last_updated'] = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    
    return updates, False

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    
    if force_refresh or not FEED_CACHE['data'] or FEED_CACHE['last_updated'] is None:
        try:
            data, is_cached = parse_release_notes()
            status = "Refreshed successfully"
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    else:
        data = FEED_CACHE['data']
        is_cached = True
        status = "Fetched from cache"
        
    return jsonify({
        'status': status,
        'last_updated': FEED_CACHE['last_updated'],
        'is_cached': is_cached,
        'count': len(data),
        'updates': data
    })

if __name__ == '__main__':
    app.run(debug=True, port=5000)
