# BigQuery Release Notes Explorer & Twitter Poster

A modern, highly polished web application built with **Python Flask** on the backend and **vanilla HTML, JavaScript, and CSS** on the frontend. It fetches, parses, and formats the official Google BigQuery release notes feed, allowing you to easily browse, search, filter, and share updates directly on X (formerly Twitter).

## Features

- **Granular Feeding Parsing**: The backend fetches Google's official BigQuery Atom feed and automatically splits daily update items into individual, category-specific release notes (Features, Changes, and Deprecations).
- **Minimalistic Sidebar**: Includes quick filter navigation (All, Features, Changes, Deprecated) and a manual **Refresh Feed** button featuring a spinning transition loader and instant sync states.
- **Search Bar**: Live search filtering by date, type, or release content.
- **Twitter/X Direct Sharing**:
  - Clicking **Tweet** on any specific update opens a custom **Draft Tweet Composer** modal.
  - Automatically structures a professional tweet (e.g. `BigQuery [FEATURE] (Date): Description... #BigQuery #GoogleCloud Link`).
  - **Auto-truncation**: Dynamically trims the summary text at word boundaries to fit exactly within X's **280-character limit**, including the link and hashtags.
  - Interactive editing workspace with character counts and real-time warnings.
  - Launches Twitter's official Web Intent interface for safe posting.
- **Modern Responsive Design**: Built with a sleek glassmorphic dark theme, glowing active accents, smooth micro-animations, and full mobile responsiveness.

## Project Structure

- `app.py`: The Flask server which handles the Atom XML requests, parses and splits HTML nodes using `BeautifulSoup`, and caches results in-memory.
- `requirements.txt`: Python package requirements (`Flask`, `requests`, `beautifulsoup4`).
- `templates/index.html`: The HTML template hosting the app structure, sidebar, dashboard, and tweet modal.
- `static/css/style.css`: Custom CSS containing our variables, responsive grid, hover states, badges, and animations.
- `static/js/main.js`: Main frontend logic handling fetches, live searching, custom tweet drafting, and event handlers.

## How to Run

1. **Ensure your environment is set up**:
   Open a terminal in the root directory. If you want to use the pre-configured virtual environment, activate it:
   ```powershell
   # Windows (PowerShell)
   .\venv\Scripts\Activate.ps1
   ```

2. **Install dependencies** (if they aren't already):
   ```bash
   pip install -r requirements.txt
   ```

3. **Start the Flask server**:
   ```bash
   python app.py
   ```

4. **Open in your browser**:
   Navigate to [http://127.0.0.1:5000](http://127.0.0.1:5000).
