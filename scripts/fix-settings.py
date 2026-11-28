import re

path = r'd:/NEXT.JS/messmate/src/components/navigation/MoreMenu.js'
content = open(path, encoding='utf-8').read()

start = content.find('\n\n          {/* Language Switch')
dark_end = content.find('\n          </div>\n        </div>\n      )}\n\n      {/* Member Edit', start)

new_section = """

          {/* Dark Mode Switch */}
          <div className="flex items-center justify-between py-3">
            <div>
              <span className="font-bold text-slate-700 block">ডার্ক মোড (Dark Mode)</span>
              <span className="text-[10px] text-slate-400">{darkMode ? 'ডার্ক মোড চালু আছে' : 'লাইট মোড চালু আছে'}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !darkMode;
                setDarkMode(next);
                if (next) {
                  document.documentElement.classList.add('dark');
                  localStorage.setItem('theme', 'dark');
                } else {
                  document.documentElement.classList.remove('dark');
                  localStorage.setItem('theme', 'light');
                }
              }}
              className={`relative w-12 h-6 rounded-full transition-colors duration-300 focus:outline-none ${
                darkMode ? 'bg-slate-700' : 'bg-slate-200'
              }`}
              aria-label="Toggle dark mode"
            >
              <span
                className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full shadow transition-transform duration-300 flex items-center justify-center text-[11px] ${
                  darkMode ? 'translate-x-6 bg-white' : 'translate-x-0 bg-white'
                }`}
              >
                {darkMode ? '🌙' : '☀️'}
              </span>
            </button>
          </div>"""

new_content = content[:start] + new_section + content[dark_end:]
open(path, 'w', encoding='utf-8').write(new_content)
print(f'Done. Before: {len(content)}, After: {len(new_content)}')
