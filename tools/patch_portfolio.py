"""Turns the Claude 'My portfolio' page into a read-only page for this website.

Usage: python3 tools/patch_portfolio.py portfolio.html
Data comes from portfolio-data.json and history.json next to it.
"""
import sys

path = sys.argv[1]
s = open(path, encoding="utf-8").read()

def rep(old, new, count=1):
    global s
    if s.count(old) < 1:
        sys.exit("pattern not found: " + old[:60])
    s = s.replace(old, new, count)

# Title and a link back to the main site
rep("<title>My portfolio</title>", "<title>Leo's portfolio</title>")
rep('<h1>Your portfolio</h1>',
    '<p style="margin:0 0 10px"><a href="index.html" style="color:var(--mute);text-decoration:none;font:600 14px Inter">← back to leo\'s site</a></p>\n  <h1>Leo\'s portfolio</h1>')

# Read-only: hide the trade form and the update button card
rep('<div class="card"><h2>Record a buy or sell</h2>', '<div class="card" hidden><h2>Record a buy or sell</h2>')
rep('Ask Claude in your project for an update any time.</p>',
    'This page is a copy of my Claude portfolio, updated when Claude syncs it.</p><p class="note" id="syncNote"></p>')

# Replace the Claude database loader with static JSON files
start = s.index("  db=await withTimeout(claude.use(\"db\"),12000);")
end = s.index("})();", start)
s = s[:start] + """  const data=await withTimeout(fetch("portfolio-data.json",{cache:"no-store"}).then(r=>r.ok?r.json():null).catch(()=>null),10000);
  clearTimeout(timer);
  if(!data){ $("asof").textContent="Couldn't load the portfolio data. Reload to try again."; return; }
  hLoaded=true; H=data.holdings; P=data.prices; CL=data.closes||{}; INS=data.insights;
  if(data.syncedAt) $("syncNote").textContent="Last synced "+new Date(data.syncedAt).toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})+".";
  renderAll();
""" + s[end:]

open(path, "w", encoding="utf-8").write(s)
print("patched", path)
