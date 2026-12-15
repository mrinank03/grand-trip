#!/bin/zsh
# Double-click to open Grand Trip in your browser. Keep this window open while you use it.
cd "$(dirname "$0")/app"
(sleep 1; open "http://localhost:8126") &
python3 -m http.server 8126
