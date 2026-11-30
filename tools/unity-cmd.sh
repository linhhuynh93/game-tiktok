#!/bin/bash
# Send commands to the running Unity Editor (EditorAutomation.cs) and print the result.
#   tools/unity-cmd.sh "build" "play" "wait 5" "screenshot /tmp/x.png" "status" "errors"
# Optional: TIMEOUT=120 (seconds).
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)/unity/Temp/EditorAutomation"
mkdir -p "$DIR"
rm -f "$DIR/result.txt"
printf '%s\n' "$@" > "$DIR/command.txt.tmp" && mv "$DIR/command.txt.tmp" "$DIR/command.txt"
deadline=$(( $(date +%s) + ${TIMEOUT:-180} ))
while [ ! -f "$DIR/result.txt" ]; do
  if [ "$(date +%s)" -ge "$deadline" ]; then
    echo "TIMEOUT: Unity did not answer (is the Editor open and has it compiled EditorAutomation.cs?)" >&2
    exit 1
  fi
  sleep 0.5
done
cat "$DIR/result.txt"
