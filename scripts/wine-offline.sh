#!/bin/bash
# CrossOver's wine for the private copy of the game, with every connection that leaves this Mac blocked
# but the one to Steam's image server. update-game-copy.sh names it as the copy's WINE_PATH.
PORT=18612
python3 "$(dirname "$0")/steam-image-proxy.py" "$PORT" &
export HTTPS_PROXY="http://127.0.0.1:$PORT"
# Wine reaches the proxy through an IPv6 address that the sandbox does not count as localhost, so its
# port is allowed by number. The proxy sees this process as its parent and ends with it.
exec /usr/bin/sandbox-exec -p '(version 1)
(allow default)
(deny network-outbound)
(allow network-outbound (remote unix))
(allow network-outbound (remote ip "localhost:*"))
(allow network-outbound (remote ip "*:'"$PORT"'"))' \
  /Applications/CrossOver.app/Contents/SharedSupport/CrossOver/bin/wine "$@"
