#!/bin/bash
set -euo pipefail
umask 022
export GIT_TERMINAL_PROMPT=0 GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null GIT_ALLOW_PROTOCOL=https
export GOMAXPROCS=1 GOMEMLIMIT=48MiB
mode=${1:?expected update or verify}
[[ $mode == update || $mode == verify ]]
repo=https://github.com/AoyuJiao/myblog.git
base=https://learnfocus.cn/
root=/var/www/learnfocus
state=/var/lib/learnfocus-sync
stage=$state/staging
newlink=$root/.current-next
rollback=$root/.current-rollback
exec 9>"$state/lock"
flock -n 9 || { echo 'Another sync is already running'; exit 1; }
old=$(readlink -- "$root/current")
[[ $old =~ ^releases/[0-9a-f]{40}$ && -s "$root/$old/index.html" ]]
echo checking > "$root/sync-status"
trap 'echo failed > "$root/sync-status"' ERR
remote=$(git -c credential.helper= ls-remote --exit-code "$repo" refs/heads/main)
rev=${remote%%$'\t'*}
[[ $rev =~ ^[0-9a-f]{40}$ && $remote == "$rev"$'\t'refs/heads/main ]]
if [[ $mode == update && ( $old == releases/38e66fc66871bb30f510274b9661e569008138ff || $old == releases/9cd8d3de6d65fae73201b7d7e102a4b055821687 ) && $rev == 04506f891ce383631b5bf6ebdee6ec5f5de0a436 ]]; then echo "Keeping published D2 while main is at $rev"; exit 0; fi
if [[ $mode == update && $old == "releases/$rev" && -s "$root/metadata/$rev" ]]; then
    echo ready > "$root/sync-status"; echo "Up to date: $rev"
    exit 0
fi
rm -rf -- "$stage"
rm -f -- "$newlink" "$rollback"
mkdir -m 0700 -- "$stage"
trap 'rm -rf -- "$stage"; rm -f -- "$newlink" "$rollback"' EXIT
repoGit=(git -c credential.helper= -c core.hooksPath=/dev/null -c gc.auto=0 -c pack.threads=1)
"${repoGit[@]}" clone --quiet --no-tags --depth=1 --single-branch --branch main -- "$repo" "$stage/src"
actual=$(git -C "$stage/src" rev-parse HEAD)
[[ $actual == "$rev" ]] || { echo 'main changed during fetch; next timer run will retry' >&2; exit 1; }
/usr/local/lib/learnfocus-sync/hugo --source "$stage/src" --baseURL "$base" --environment production --minify --destination "$stage/site" --cacheDir "$stage/cache"
for file in index.html posts/index.html scripts/index.html 404.html; do test -s "$stage/site/$file"; done
bad=$(find "$stage/site" ! -type f ! -type d -print -quit)
[[ -z $bad ]]
if grep -lE '(localhost:1313|/livereload\.js)' "$stage/site/index.html" "$stage/site/posts/index.html" "$stage/site/scripts/index.html"; then
    echo 'Refusing to publish development URLs' >&2; exit 1
fi
python3 -I /usr/local/lib/learnfocus-sync/render.py "$stage/src" "$stage/site" /var/www/learnfocus-quiz/current/quiz/index.html "$stage/metadata" "$rev"
chmod -R u+rwX,go+rX,go-w -- "$stage/site"
echo "Validated production build $rev ($(find "$stage/site" -type f | wc -l) files)"
if [[ $mode == verify ]]; then exit 0; fi
install -m 644 "$stage/metadata" "$root/metadata/$rev"
release=$root/releases/$rev
if [[ ! -e "$release" && ! -L "$release" ]]; then
    mv -T -- "$stage/site" "$release"
fi
[[ -d "$release" && ! -L "$release" && -s "$release/index.html" ]]
ln -s -- "$old" "$rollback"
ln -s -- "releases/$rev" "$newlink"
mv -Tf -- "$newlink" "$root/current"
if ! curl --fail --silent --show-error --max-time 8 --noproxy '*' --connect-to 8.140.52.111:443:127.0.0.1:443 -o "$stage/served.html" https://8.140.52.111/ || ! cmp -s "$stage/served.html" "$release/index.html"; then
    mv -Tf -- "$rollback" "$root/current"
    echo failed > "$root/sync-status"; echo "HTTP validation failed; restored $old" >&2
    exit 1
fi
echo ready > "$root/sync-status"
echo "Published $rev; previous version: ${old#releases/}"
# Keep the previous two release trees for rollback; cleanup is a separate maintenance task.
