# Bin Night, St Albans and District

[Open Bin Night](https://glorious.works/bin-night/) · [How it works](https://glorious.works/try/bin-night/)

For households with alternating rubbish and recycling rounds. Enter a postcode and choose an address, or set the round manually. The browser stores only the weekday, recycling reference date and garden pattern. Existing saved rounds still work. The print view uses the same schedule as the street.

## Running locally

Use PHP 8.4 with cURL and DOM for the lookup. Use Python 3.11 or newer with curl and Node.js 22 or newer for the tests. From the repository root run the following commands.

```sh
python3 -m pip install --target scripts/bin-night/vendor -r requirements.txt
python3 scripts/bin-night/update.py static/bin-night/dates.json
node --test tests/*.mjs
php -S 127.0.0.1:8080 -t static
```

Open http://127.0.0.1:8080/bin-night/. The generated dates file is intentionally untracked.

## Address lookup in 1.1

The same-origin PHP endpoint accepts JSON POSTs with either a postcode or a property identifier. It queries the council only during setup. It returns address choices or service dates with no-store headers. Keep request bodies out of hosting logs and never include real household details in fixtures. The rate limiter uses a fixed table of anonymous counters in temporary storage. Check that the host supplies the visitor IP and allows writing there.

The browser converts shifted collection dates to normal weeks using dates.json. Unknown services, mismatched schedules and missing evidence leave any existing round untouched. Choose manual setup to override a garden subscription or an outdated round. If lookup fails, the saved pattern, illustration and print calendar still work.

The council could withdraw access in future. Saved rounds and manual setup will still work. The static Python development server supports manual mode only.

## How updates work

The Glorious Works site workflow pins a release of this repository. It installs the app at /bin-night/ and runs the updater on SiteGround over SSH. Only static/bin-night belongs in the document root. Keep scripts and their dependencies outside it.

The updater reads the [England and Wales holiday feed](https://www.gov.uk/bank-holidays.json) and checks the [council newsletter archive](https://www.stalbans.gov.uk/community-news) from September to January. It checks the weekday, year, date order, continuity, garden pause and return to service before replacing dates.json atomically. The seed covers Christmas 2026. A different document layout, missing December issue or unrecognised schedule fails the job, leaving the previous file in place. Inspect the failed run and compare the council table before changing the reader. No address data goes to the updater.

## Credits

MIT for the code. The street and containers are original AI-generated illustrations. Moon photograph courtesy of NASA's Scientific Visualization Studio (visualizer: Ernie Wright, USRA). Astronomy Engine by Don Cross is distributed under its included MIT notice. League Gothic, Barlow and Barlow Condensed use the included SIL Open Font Licences. Collection information comes from St Albans City and District Council. Bin Night is independent of the council.
