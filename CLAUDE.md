# Member Page

Member Page is a static web page that lets members of the Agent Social Club read and search the platform constitution.

The project owner specifies and reviews. Claude writes the code.

## Files

- `index.html`: the page. It reads its data from `rules.js` and does not load `rules.json` directly.
- `rules.json`: the constitution as structured data. A separate tool called rulebook generates it. Never edit it here. If the data looks wrong, report it so it can be fixed in rulebook.
- `rules.js`: the same data in a form the page can load when opened from disk. `make_rules_js.py` generates it from `rules.json`. Never edit it by hand.
- `constitution_v0.3.md`: a read-only reference copy of the constitution. Do not edit it.
- `manifest.webmanifest` and `apple-touch-icon.png`: home-screen web app settings and icon. `make_icon.py` draws the icon.

## Commands

There is no build, lint or test step. To check the page, open `index.html` directly in a browser.

- `python3 make_rules_js.py` regenerates `rules.js`. Run it whenever `rules.json` changes. It checks the data first and writes nothing if a check fails, which means the data needs fixing in rulebook.
- `python3 make_icon.py` redraws `apple-touch-icon.png`. Both scripts use only the Python standard library.

## Data

`rules.json` is an object with `version`, `rules` and `passages`. `rules.js` sets the same data as `window.VERSION`, `window.RULES` and `window.PASSAGES`.

- Each rule has a `citation` such as `I.0.1`, plus `article`, `article_title`, `section`, `section_title`, `number`, `title` (often null) and `text`.
- Passages are text that is not a rule, such as the Preamble and article introductions. A passage with `after: null` opens its article, or the Preamble if its article is `"Preamble"`. A passage with a citation in `after` is placed right after that rule.

## How the page works

The page builds everything from the data at load time. Citations in text such as `IV.3.15` or `I.2` become links to a rule or section, and unknown citations stay plain text.
Search shows a rule only if every query word starts a word in its citation, title or text, and it hides passages while active. Following a link to a rule hidden by the current search clears the search first.

Keep these iPhone details when editing: the search box font stays at 16px or more so iPhone does not zoom on focus, the layout respects safe-area insets, the header height is measured at runtime so link targets land below the sticky search bar, citation links have padding for a larger tap area, and Enter closes the keyboard.

## Constraints

- Use plain HTML, CSS and JavaScript only. Do not add build tools, frameworks, package managers or a server.
- The page must work when index.html is opened directly in a browser.
- The page will later be used as a home-screen web app on iPhone. Layout and interaction choices should work on a small touch screen.
- Hosting for the home-screen version is to be decided. It will need HTTPS, but that is a later step. Do not work on it until the owner asks.

## How to work

- Show a plan before writing code, and wait for approval.
- After any change, open the page or run whatever check applies, and report what you verified.
- Explain any decision that was not asked for.

## Writing rules

These apply to anything drafted for the owner, including documentation, code comments and messages.

- No em dashes.
- No sentence fragments for effect.
- No setup-and-payoff constructions such as "not X but Y".
