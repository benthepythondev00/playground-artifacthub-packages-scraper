# Artifact Hub package explorer for Apify

Compare Helm chart and application versions, inspect package signatures, and generate a capped API request for the [Artifact Hub Packages Scraper](https://apify.com/benthepythondev/artifacthub-packages-scraper). The explorer is free and works offline.

**[Download the explorer](https://github.com/benthepythondev00/playground-artifacthub-packages-scraper/raw/refs/heads/main/index.html)** and open the saved HTML file in a browser. If your browser displays source, save the link as `index.html`. The font, schemas, and examples are embedded. No install or token is needed.

![Request editor and version comparison for three nginx packages](explorer.png)

## Which nginx version should I compare?

In the [saved search](examples/nginx.json), Bitnami chart `25.2.22` and CloudPirates chart `0.16.22` both report nginx `1.31.11`. Use `version` to track a specific package release and `app_version` to compare the underlying software. Keep `package_id` for joins. A package name alone can match several repositories.

Select a repository, then filter the fields by `signed`, `verified_publisher`, or `security_summary`. A [verified publisher](https://artifacthub.io/docs/topics/repositories/#verified-publisher) controls the repository. Signature and scan data are separate. A missing report is unknown, even when another package has zero critical findings.

The right side shows a saved example until you choose **Load dataset JSON**. Import a JSON array from the default Apify dataset, up to 5 MiB and 1,000 rows. File contents stay local. Editing the request changes the code sample only.

## Make an API request

Edit the input JSON and choose Python, cURL, or JSON. The default [input](examples/input.json) searches for `nginx` with `maxResults` set to 3. Preview the [Python sample](examples/packages.py) with Python 3.9 or later from the repository root.

```sh
python3 examples/packages.py --dry-run
```

For a billable run, set `APIFY_TOKEN` in your local environment using [Apify Console](https://console.apify.com/settings/integrations). Keep it out of the input, URLs and version control. Choose **one** command. Each starts a separate run.

```sh
python3 examples/packages.py --run > packages.json
```

Or use [Bash and cURL](examples/packages.sh) with curl 7.76 or later.

```sh
bash examples/packages.sh > packages.json
```

Load `packages.json` in the explorer. If a call times out, check your Apify runs before retrying. The Python script writes `.packages-first-use.json` once in the current directory after the first valid nonempty response. It contains only the event name and row count. Nothing is reported back to the publisher.

## What does the Actor return?

Platform engineers can search Helm and OCI package metadata. The synchronous API returns an array with up to 17 mapped fields per row, including repository URLs, publisher, stars, deprecation flags and signature types. Fields can be null. The [output schema](schema/output.json) describes a dataset link. The [dataset view](schema/dataset.json) lists columns. The [row schema](schema/row.json) is a local import contract inferred from the parser.

## Why is the limit 60?

The [published input schema](schema/input.json) allows 1 through 1,000. Build 1.0.1 sends that number as a single search limit. On 18 December 2026 Artifact Hub returned 60 rows for a limit of 60 and HTTP 400 for 61. The explorer restricts exports to 1 through 60. The sample rows came from the live Artifact Hub search API through the Actor’s local parser on that date.

## How much does it cost?

At the [Apify Free tier rates](https://apify.com/benthepythondev/artifacthub-packages-scraper/pricing) checked on 18 December 2026, the 512 MB start costs $0.00005 and each saved row costs $0.002. The default scripts set `maxTotalChargeUsd=0.00605` for three rows. Raw JSON input alone does not set a billing cap. Check current rates before running.

## Rebuild and test

Use Python 3.9+ and Node.js 20+. No libraries are required.

```sh
python3 build.py
python3 -m unittest discover -s tests
node --test tests/request.test.cjs
```

The code is MIT licensed. IBM Plex Sans is supplied under the [SIL Open Font License](OFL.txt). Package metadata belongs to its respective publishers. This independent tool is unaffiliated with Artifact Hub or the listed package publishers.
