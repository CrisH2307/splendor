#!/bin/sh
# Puts the page online. The branch gh-pages holds the finished page and nothing else, with one commit for each time.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin
if [ -n "$(git status --porcelain)" ] || [ "$(git rev-parse HEAD)" != "$(git rev-parse origin/main)" ]; then
  echo 'Commit and push to main first. The page online says which commit it was made from.'
  exit 1
fi
npm test
npm run build
# An index of its own, so nothing changes in this folder.
GIT_DIR="$(git rev-parse --absolute-git-dir)"
GIT_INDEX_FILE="$GIT_DIR/index-gh-pages"
export GIT_DIR GIT_INDEX_FILE
trap 'rm -f "$GIT_INDEX_FILE"' EXIT
git -C dist --work-tree=. add --all --force .
tree=$(git write-tree)
last=$(git rev-parse --verify --quiet origin/gh-pages || true)
if [ -n "$last" ] && [ "$(git rev-parse "$last^{tree}")" = "$tree" ]; then
  echo 'The page online is up to date.'
  exit 0
fi
commit=$(git commit-tree "$tree" ${last:+-p "$last"} -m "site: main at $(git rev-parse --short HEAD)")
git push --quiet origin "$commit:refs/heads/gh-pages"
echo 'Pushed. GitHub shows the new page after a minute or two.'
