"""Refresh the copy of the DigiSylva inventory tables that the Forest Inventory page shows.

The page (pages/forest-inventory.html) draws the plot and tree tables of the DigiSylva dataset on
Harvard Dataverse (doi:10.7910/DVN/A3EUOQ). A copy of the two tables is kept in
assets/Inventory_Data/ so that the page opens fast and keeps working when Dataverse cannot be reached:

    DigiSylva_Plot_Data.csv   one row per plot, exactly as published
    DigiSylva_Tree_Data.csv   one row per tree, exactly as published
    dataset.json              which version of the dataset the two files come from, with their checksums

Every time the page opens it compares dataset.json with the live record. When the record holds newer
tables, the page reads them straight from Harvard Dataverse, so it never shows outdated data. Running
this script again brings the stored copy back in step:

    python update_inventory_data.py            download the current tables and rewrite dataset.json
    python update_inventory_data.py --check    only report whether the stored copy is current

Needs only the Python standard library. To follow another dataset, change DOI here and DATASET.doi in
pages/forest-inventory.html.
"""
import argparse
import hashlib
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

DOI = "10.7910/DVN/A3EUOQ"
SERVER = "https://dataverse.harvard.edu"
TABLES = {                                     # table -> name of the published file, without its extension
    "plot": "DigiSylva_Plot_Data",
    "tree": "DigiSylva_Tree_Data",
}
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "assets", "Inventory_Data")
MANIFEST = "dataset.json"
AGENT = "inventory-data-updater/1.0"          # Harvard Dataverse answers 403 to names containing "python-urllib"


def log(*args):
    print(time.strftime("%H:%M:%S"), *args, flush=True)


def get(url, tries=4):
    """Bytes of a URL, retried a few times with a growing pause."""
    last = None
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": AGENT, "Accept": "*/*"})
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.read()
        except (urllib.error.URLError, TimeoutError, ConnectionError) as err:
            last = err
            if isinstance(err, urllib.error.HTTPError) and err.code in (400, 401, 403, 404):
                break
            time.sleep(2 * (attempt + 1))
    raise SystemExit("Could not read %s\n  %s" % (url, last))


def read_record():
    """The latest published version of the dataset: its details and the two tables."""
    url = "%s/api/datasets/:persistentId/?persistentId=doi:%s" % (SERVER, urllib.parse.quote(DOI, safe="/"))
    version = json.loads(get(url).decode("utf-8"))["data"]["latestVersion"]
    fields = {f["typeName"]: f["value"] for f in version["metadataBlocks"]["citation"]["fields"]}
    record = {
        "doi": DOI,
        "title": fields.get("title", ""),
        "authors": [a["authorName"]["value"] for a in fields.get("author", [])],
        "publisher": "Harvard Dataverse",
        "version": "%s.%s" % (version["versionNumber"], version["versionMinorNumber"]),
        "released": (version.get("releaseTime") or "")[:10],
        "published": (version.get("citationDate") or version.get("publicationDate") or "")[:10],
        "license": (version.get("license") or {}).get("name", ""),
        "tables": {},
    }
    for entry in version["files"]:
        data_file = entry["dataFile"]
        original = data_file.get("originalFileName") or data_file["filename"]     # the file as it was uploaded
        for table, stem in TABLES.items():
            if re.fullmatch(re.escape(stem) + r"\.(csv|tab|tsv)", original, re.I):
                record["tables"][table] = {
                    "file": original,
                    "id": data_file["id"],
                    "md5": data_file.get("md5", ""),
                    "bytes": data_file.get("originalFileSize") or data_file["filesize"],
                    # Dataverse turns a table into a .tab file; ?format=original returns the upload itself
                    "original": "originalFileName" in data_file,
                }
    missing = [t for t in TABLES if t not in record["tables"]]
    if missing:
        raise SystemExit("The dataset has no file for: %s (looked for %s)" % (
            ", ".join(missing), ", ".join(TABLES[t] + ".csv" for t in missing)))
    return record


def stored_manifest():
    try:
        with open(os.path.join(OUT, MANIFEST), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def md5_of(path):
    digest = hashlib.md5()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def is_current(record):
    """True when dataset.json and the stored files match the live record."""
    stored = stored_manifest()
    if not stored:
        return False
    for table, live in record["tables"].items():
        mine = (stored.get("tables") or {}).get(table) or {}
        path = os.path.join(OUT, mine.get("file", ""))
        if mine.get("md5") != live["md5"] or not os.path.isfile(path) or md5_of(path) != live["md5"]:
            return False
    return stored.get("version") == record["version"]


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--check", action="store_true", help="only report whether the stored copy is current")
    args = parser.parse_args()

    record = read_record()
    log("Harvard Dataverse: doi:%s, version %s, released %s" % (DOI, record["version"], record["released"]))
    if is_current(record):
        log("The stored copy in assets/Inventory_Data is current. Nothing to do.")
        return 0
    if args.check:
        stored = stored_manifest()
        log("The stored copy is %s." % ("version " + stored.get("version", "?") if stored else "missing"),
            "Run this script without --check to update it.")
        return 1

    os.makedirs(OUT, exist_ok=True)
    for table, info in record["tables"].items():
        url = "%s/api/access/datafile/%s%s" % (SERVER, info["id"], "?format=original" if info.pop("original") else "")
        data = get(url)
        found = hashlib.md5(data).hexdigest()
        if info["md5"] and found != info["md5"]:
            raise SystemExit("%s: checksum %s does not match the one Dataverse lists (%s). Nothing was changed."
                             % (info["file"], found, info["md5"]))
        info["md5"] = found
        info["bytes"] = len(data)
        temp = os.path.join(OUT, info["file"] + ".part")
        with open(temp, "wb") as f:
            f.write(data)
        os.replace(temp, os.path.join(OUT, info["file"]))
        log("  %s  %s bytes, checksum verified" % (info["file"], format(len(data), ",")))

    record["retrieved"] = time.strftime("%Y-%m-%d")
    temp = os.path.join(OUT, MANIFEST + ".part")
    with open(temp, "w", encoding="utf-8", newline="\n") as f:
        json.dump(record, f, indent=2)
        f.write("\n")
    os.replace(temp, os.path.join(OUT, MANIFEST))
    log("Wrote %s. Upload assets/Inventory_Data with the site." % MANIFEST)
    return 0


if __name__ == "__main__":
    sys.exit(main())
