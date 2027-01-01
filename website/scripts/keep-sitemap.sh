#!/usr/bin/env bash
# Puts the sitemap of the build that just went live into the branch live-site, from where the
# next build reads the date of each page. A release can't hold it, because this repository
# never changes a release. The branch has one commit, which each deploy replaces.
#
#   keep-sitemap.sh <folder with sitemap.xml and sitemap-manifest.json> <address of the repository>
set -euo pipefail
folder=$(mktemp -d)
trap 'rm -rf "$folder"' EXIT
cp "$1/sitemap.xml" "$1/sitemap-manifest.json" "$folder/"
cd "$folder"
git init --quiet
git add .
git -c user.name=deploy -c user.email=deploy@users.noreply.github.com -c commit.gpgsign=false \
  commit --quiet --message "The sitemap of the live site"
git push --quiet --force "$2" HEAD:refs/heads/live-site
