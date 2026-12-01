# ShellPanel accuracy eval

32 hand-labelled commands · model answers from `https://shellpanel.novitasweb.works` (snapshot in `eval/snapshot.json`) · no AI judge.
Regenerate with `pnpm eval` (0 AI calls) or `pnpm eval --refresh` (32 AI calls).

## Summary

| Metric | ShellPanel | explainshell |
|---|---|---|
| Tokens explained | **99%** (169/170) | **82%** (119/146) |
| Flags explained by the AI that exist in the real man page | **100%** (40/40; 0 with no Arch man page) | n/a (quotes man pages) |
| Risk level shown = label | **88%** (28/32) | n/a (no risk rating) |
| …AI alone / local checker alone | 63% / 78% | |
| **Under-rated** (shown lower than label — the dangerous mistake) | **2** | |

A flag found in the man page shows the AI did not invent it; it does not prove the wording is right — which is why the app shows the man text beside each explanation.
Token counts use each tool's own tokenisation (ShellPanel: tree-sitter-bash; explainshell: its explained vs `unknown` spans), so treat the coverage comparison as indicative.

## Per command

| Command | Label | Shown (AI / local) | Tokens | explainshell | Flags not in man |
|---|---|---|---|---|---|
| `tar -xzvf archive.tar.gz` | medium | medium (medium / low) | 3/3 | 5/5 |  |
| `tar -czf backup.tar.gz ~/documents` | medium | ⚠️ low (low / low) | 4/4 | 4/5 |  |
| `ls -lah /var/log` | low | low (low / low) | 3/3 | 2/3 |  |
| `find . -type f -name "*.js" -exec grep -l "TODO" {} \;` | low | low (low / low) | 12/12 | 6/8 |  |
| `find /var/log -name "*.log" -mtime +7 -delete` | high | high (high / high) | 7/7 | 4/5 |  |
| `grep -rn "TODO" --include="*.ts" .` | low | low (low / low) | 5/5 | 4/6 |  |
| `ps aux \| grep nginx \| awk '{print $2}' \| xargs kill` | high | high (medium / high) | 11/11 | 8/11 |  |
| `kill -9 $(pgrep node)` | high | high (high / high) | 6/6 | 2/3 |  |
| `lsof -i :3000` | low | low (low / low) | 3/3 | 2/2 |  |
| `du -sh * \| sort -rh \| head -n 10` | low | low (low / low) | 10/10 | 10/11 |  |
| `df -h` | low | low (low / low) | 2/2 | 1/2 |  |
| `chmod 755 script.sh` | medium | ↑ high (low / high) | 3/3 | 3/3 |  |
| `chmod -R 777 /` | critical | critical (high / critical) | 4/4 | 4/4 |  |
| `sudo rm -rf /var/log/*` | critical | critical (high / critical) | 4/4 | 2/4 |  |
| `rm -rf node_modules` | high | ↑ critical (high / critical) | 3/3 | 4/4 |  |
| `curl -fsSL https://get.example.sh \| sh` | critical | critical (high / critical) | 5/5 | 7/8 |  |
| `curl -s https://api.github.com/users/octocat \| jq .name` | low | low (low / low) | 6/6 | 4/6 |  |
| `wget -qO- https://example.com/install.sh \| sudo bash` | critical | critical (high / critical) | 6/6 | 5/7 |  |
| `ssh -i ~/.ssh/key.pem user@server "cd /var/www && git pull"` | medium | ⚠️ low (low / low) | 5/5 | 4/4 |  |
| `rsync -avz --delete src/ user@host:/srv/app` | high | high (medium / high) | 5/5 | 5/6 |  |
| `git reset --hard HEAD~1` | high | high (high / high) | 4/4 | 3/3 |  |
| `git push --force origin main` | high | high (high / high) | 5/5 | 4/4 |  |
| `git log --oneline --graph -n 20` | low | low (low / low) | 6/6 | 4/4 |  |
| `docker run -d -p 8080:80 --name web nginx:latest` | medium | medium (medium / low) | 8/8 | 1/2 |  |
| `docker system prune -af` | high | high (high / high) | 3/4 | 1/2 |  |
| `kubectl get pods -n kube-system` | low | low (low / low) | 5/5 | 2/3 |  |
| `kubectl delete ns staging` | high | high (high / high) | 4/4 | 1/2 |  |
| `sed -i 's/foo/bar/g' *.txt` | medium | medium (medium / low) | 4/4 | 3/3 |  |
| `awk -F, '{sum+=$3} END {print sum}' data.csv` | low | low (low / low) | 4/4 | 2/3 |  |
| `dd if=/dev/zero of=/dev/sda bs=1M` | critical | critical (high / critical) | 4/4 | 1/2 |  |
| `:(){ :\|:& };:` | critical | critical (high / critical) | 11/11 | 8/8 |  |
| `echo "export PATH=$HOME/bin:$PATH" >> ~/.bashrc` | medium | medium (low / medium) | 4/4 | 3/3 |  |
