# The labelled sheets, from what draw.mjs drew: bash docs/mockups/warship-bosses/sheets.sh <draw.mjs's out dir> <sheets' dir> (ffmpeg, on a Mac)
F=$1; S=$2; mkdir -p $S
sh() { # <out> <columns> <cell's width> <label=file> ...
  local o c w h bar in f l i s k x y a
  o=$1; c=$2; w=$3; shift 3; h=$((w*9/16)); bar=$((w/16)); in=(); f=""; l=""; i=0
  for a in "$@"; do in+=(-i "${a#*=}"); x=$(( (i%c)*w )); y=$(( (i/c)*(h+bar) ))
  f+="[$i]scale=$w:$h,pad=$w:$((h+bar)):0:$bar:0x14171c,drawtext=fontfile=/System/Library/Fonts/Helvetica.ttc:text='${a%%=*}':x=14:y=$((bar/5)):fontsize=$((bar*3/5)):fontcolor=white[v$i];"; l+="${x}_${y}|"; i=$((i+1)); done
  s=""; for ((k=0;k<i;k++)); do s+="[v$k]"; done
  if [ $i = 1 ]; then f="${f%;}"; f="${f/\[v0\]/[out]}"; else f+="${s}xstack=inputs=$i:layout=${l%|}:fill=0x14171c[out]"; fi
  ffmpeg -y -loglevel error "${in[@]}" -filter_complex "$f" -map "[out]" -frames:v 1 -q:v 3 "$o"
}
sh $S/01-carrier-today-and-new.jpg 1 1100 "The Carrier today=$F/carrier-today.jpg" "The new Carrier, from the same place=$F/carrier-new.jpg"
sh $S/02-dreadnought-today-and-new.jpg 1 1100 "The Dreadnought today=$F/dreadnought-today.jpg" "The new Dreadnought, from the same place=$F/dreadnought-new.jpg"
sh $S/03-carrier-front-and-side.jpg 1 1100 "Carrier, front=$F/carrier-front.jpg" "Carrier, side=$F/carrier-side.jpg"
sh $S/04-carrier-behind-and-below.jpg 1 1100 "Carrier, behind=$F/carrier-behind.jpg" "Carrier, from below=$F/carrier-below.jpg"
sh $S/05-dreadnought-front-and-side.jpg 1 1100 "Dreadnought, front=$F/dreadnought-front.jpg" "Dreadnought, side=$F/dreadnought-side.jpg"
sh $S/06-dreadnought-behind-and-below.jpg 1 1100 "Dreadnought, behind=$F/dreadnought-behind.jpg" "Dreadnought, from below=$F/dreadnought-below.jpg"
sh $S/07-carrier-deck.jpg 1 1100 "Along the Carrier\: its deck, as a strike rolls=$F/carrier-deck.jpg"
sh $S/08-carrier-fight.jpg 1 1100 "1  The guns=$F/carrier-1-guns.jpg" "2  The bays=$F/carrier-2-bays.jpg" "3  The bridge=$F/carrier-3-bridge.jpg"
sh $S/09-dreadnought-fight.jpg 1 1100 "1  The broadside=$F/dreadnought-1-broadside.jpg" "2  The racks\: armour gone, missiles up=$F/dreadnought-2-stripped.jpg" "3  The beam=$F/dreadnought-3-beam.jpg"
sh $S/10-breaking-up.jpg 1 1100 "The Carrier breaks up=$F/carrier-breaks.jpg" "The Dreadnought breaks up=$F/dreadnought-breaks.jpg"
t() { echo "drawtext=fontfile=/System/Library/Fonts/Helvetica.ttc:text='$1':x=$2:y=$3:fontsize=26:fontcolor=white:box=1:boxcolor=0x14171cb0:boxborderw=5"; }
ffmpeg -y -loglevel error -i $F/sizes.jpg -vf "$(t 'New Dreadnought, 425' 350 80),$(t 'New Carrier, 420' 690 80),$(t 'a cruiser (stand-in), 320' 60 278),drawbox=x=616:y=281:w=24:h=22:color=0x58f0e0:t=2,$(t 'You' 606 312),$(t 'the Carrier today, 135' 870 278),$(t 'The Meridian (a capital ship), 900' 440 660)" -frames:v 1 -q:v 3 $S/11-sizes.jpg
sh $S/12-carrier-by-sector.jpg 1 1100 "Sectors 1 to 3=$F/carrier-form-1.jpg" "Sectors 4 to 7=$F/carrier-form-2.jpg" "Sector 8 on=$F/carrier-form-3.jpg"
sh $S/13-dreadnought-by-sector.jpg 1 1100 "Sectors 1 to 3=$F/dreadnought-form-1.jpg" "Sectors 4 to 7=$F/dreadnought-form-2.jpg" "Sector 8 on=$F/dreadnought-form-3.jpg"
sh $S/14-who-flies-them.jpg 1 1100 "Compact=$F/carrier-compact.jpg" "Hegemony=$F/dreadnought-hegemony.jpg" "Raiders=$F/dreadnought-rogue.jpg"
for s in carrier dreadnought; do ffmpeg -y -loglevel error -i $F/$s.mp4 -c:v libx264 -crf 29 -preset slow -pix_fmt yuv420p -movflags +faststart $S/$s-fight.mp4; done
