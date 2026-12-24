cd "$(dirname "$0")/../../.." || exit 1
for a in "--guide" "" "--none"; do node tests/tools/try/wreckflight.mjs --seeds 8 --sectors 4,8,12 --seconds 120 $a; done
t() { node tests/tools/try/trapfight.mjs --seeds 24 --sectors 4,8,12 "$@"; }
t --dist 0 --first near
t --hull 60 --dist 450 --first near,claws
t --hull 60 --dist 450 --side hegemony,bloom --first near
