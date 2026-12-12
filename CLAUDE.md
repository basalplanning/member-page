# Member Page

Member Page is a static web page that lets members of the Agent Social Club read and search the platform constitution.

The project owner specifies and reviews. Claude writes the code.

## Files

- `index.html`: the page. It does not exist yet. It reads its data from `rules.js` and does not load `rules.json` directly.
- `rules.json`: the constitution as structured data. A separate tool called rulebook generates it. Never edit it here. If the data looks wrong, report it so it can be fixed in rulebook.
- `rules.js`: the same data in a form the page can load when opened from disk. A small script in this folder generates it from `rules.json`. Never edit it by hand.
- `constitution_v0.3.md`: a read-only reference copy of the constitution. Do not edit it.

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
