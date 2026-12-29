export interface LookingForOption {
  id: string;
  label: string;
  hint: string;
}

export interface DateIdea {
  id: string;
  category: 'hobby' | 'good_deed' | 'date';
  title: string;
  detail: string;
}

export const LOOKING_FOR_OPTIONS: LookingForOption[] = [
  { id: 'serious_relationship', label: 'Serious relationship', hint: 'Ready to build something real' },
  { id: 'casual_dating', label: 'Casual dating', hint: 'Keep it light and see who you click with' },
  { id: 'friends_first', label: 'Friends first', hint: 'Connection before labels' },
  { id: 'marriage_minded', label: 'Marriage-minded', hint: 'Looking toward a lifelong partner' },
  { id: 'long_term_slow', label: 'Long-term, take it slow', hint: 'Steady, no rush' },
  { id: 'exclusive_dating', label: 'Exclusive dating', hint: 'One person at a time' },
  { id: 'open_to_anything', label: 'Open to anything', hint: 'See where chemistry goes' },
  { id: 'activity_partner', label: 'Activity partner', hint: 'Someone to do hobbies with' },
  { id: 'travel_companion', label: 'Travel companion', hint: 'Explore a city or trip together' },
  { id: 'short_term_fun', label: 'Short-term fun', hint: 'A few great dates, no pressure' },
  { id: 'life_partner', label: 'Life partner', hint: 'Someone to build a life with' },
  { id: 'see_where_it_goes', label: 'See where it goes', hint: 'Curious, honest, no script' },
];

export const DATE_IDEAS: DateIdea[] = [
  // 50 hobbies they may never have done
  { id: 'h01', category: 'hobby', title: 'Beginner pottery wheel', detail: 'Shared studio session — make one mug each.' },
  { id: 'h02', category: 'hobby', title: 'Indoor rock climbing intro', detail: 'First-time belay class at a public gym.' },
  { id: 'h03', category: 'hobby', title: 'Drop-in salsa lesson', detail: 'Community hall beginner hour.' },
  { id: 'h04', category: 'hobby', title: 'Archery range taster', detail: 'Public range, rent the bows, keep score.' },
  { id: 'h05', category: 'hobby', title: 'Night stargazing walk', detail: 'Park hill with a free star-map app.' },
  { id: 'h06', category: 'hobby', title: 'Thrift-flip challenge', detail: 'Each picks a €5 item and restyles it.' },
  { id: 'h07', category: 'hobby', title: 'Board-game café firsts', detail: 'Play a game neither of you knows.' },
  { id: 'h08', category: 'hobby', title: 'Karaoke duet night', detail: 'Pick one song neither has sung.' },
  { id: 'h09', category: 'hobby', title: 'Paint-a-mug studio', detail: 'Color cheap ceramics, pick up later.' },
  { id: 'h10', category: 'hobby', title: 'City bike-share loop', detail: 'One new neighborhood, no fancy rental shop.' },
  { id: 'h11', category: 'hobby', title: 'Film-photo walk', detail: 'Disposable cameras, develop later if you want.' },
  { id: 'h12', category: 'hobby', title: 'Community cooking class', detail: 'Library or rec-center demo, not a chef’s table.' },
  { id: 'h13', category: 'hobby', title: 'Bowling league night', detail: 'Walk-in lanes, keep it silly.' },
  { id: 'h14', category: 'hobby', title: 'Mini-golf park', detail: 'Outdoor or indoor — loser buys fries.' },
  { id: 'h15', category: 'hobby', title: 'Public ice rink', detail: 'Rent skates, hold the rail if needed.' },
  { id: 'h16', category: 'hobby', title: 'Origami picnic table', detail: 'Paper from a stationery shop, sit in a plaza.' },
  { id: 'h17', category: 'hobby', title: 'Open-mic poetry hour', detail: 'Listen first; clap loud; optional one-line read.' },
  { id: 'h18', category: 'hobby', title: 'Sketch-in-the-park', detail: 'Cheap pencils, draw the same bench.' },
  { id: 'h19', category: 'hobby', title: 'Public pool lap + splash', detail: 'Municipal pool, not a spa day.' },
  { id: 'h20', category: 'hobby', title: 'Table-tennis rec center', detail: 'Pay the hourly table, first to 21.' },
  { id: 'h21', category: 'hobby', title: 'Chess in the square', detail: 'Bring a travel set or use public tables.' },
  { id: 'h22', category: 'hobby', title: 'Community garden volunteer hour', detail: 'Ask the coordinator for a weeding shift.' },
          { id: 'h23', category: 'hobby', title: 'Thrift vinyl crate-dig', detail: 'Each picks one cheap record to play later.' },
  { id: 'h24', category: 'hobby', title: 'Birdwatching starter walk', detail: 'Free park trail and a bird field guide.' },
  { id: 'h25', category: 'hobby', title: 'Roller-rink afternoon', detail: 'Public session, laugh at the falls.' },
  { id: 'h26', category: 'hobby', title: 'Library maker-space', detail: '3D print a tiny charm or use the button maker.' },
  { id: 'h27', category: 'hobby', title: 'Beginner yoga drop-in', detail: 'Donation-based studio or park class.' },
  { id: 'h28', category: 'hobby', title: 'Ukulele 30-minute lesson', detail: 'A short tutorial plus two cheap ukes from a pawn shop.' },
  { id: 'h29', category: 'hobby', title: 'Flea-market treasure hunt', detail: '€10 budget each, swap finds at the end.' },
  { id: 'h30', category: 'hobby', title: 'Sunrise stretch on a pier', detail: 'No gym — just show up and breathe.' },
  { id: 'h31', category: 'hobby', title: 'Public tennis-wall rally', detail: 'Bring two cheap rackets, hit against the wall.' },
  { id: 'h32', category: 'hobby', title: 'Community choir drop-in', detail: 'Many churches/community halls welcome first-timers.' },
  { id: 'h33', category: 'hobby', title: 'Kite in an open field', detail: 'One cheap kite, take turns.' },
  { id: 'h34', category: 'hobby', title: 'Museum free-hour', detail: 'Hit the donation/free evening, pick one room.' },
  { id: 'h35', category: 'hobby', title: 'Language tandem café', detail: 'Teach each other 10 words of a language you barely know.' },
  { id: 'h36', category: 'hobby', title: 'Geocaching first find', detail: 'Free app, hunt one cache in a park.' },
  { id: 'h37', category: 'hobby', title: 'Frisbee in the park', detail: 'One disc, no league, keep it moving.' },
  { id: 'h38', category: 'hobby', title: 'Puzzle race at a café', detail: '100-piece puzzle, first to finish sips last.' },
  { id: 'h39', category: 'hobby', title: 'Street-dance tutorial', detail: 'Phone speaker in a plaza, one 5-minute routine.' },
  { id: 'h40', category: 'hobby', title: 'Plant-swap market', detail: 'Bring a cutting or buy a €3 herb.' },
  { id: 'h41', category: 'hobby', title: 'Calligraphy postcard hour', detail: 'Write one card to a stranger / future you.' },
  { id: 'h42', category: 'hobby', title: 'Public observatory night', detail: 'Many cities have free telescope evenings.' },
  { id: 'h43', category: 'hobby', title: 'Skatepark spectate + try', detail: 'Borrow or rent a board, stay in the beginner bowl.' },
  { id: 'h44', category: 'hobby', title: 'Community theatre matinee', detail: 'Cheap local production, discuss at the lobby.' },
  { id: 'h45', category: 'hobby', title: 'Juggling starter kit', detail: 'Three beanbags, 20 minutes in a park.' },
  { id: 'h46', category: 'hobby', title: 'Map-free bus adventure', detail: 'Pick a random bus, ride 4 stops, walk back.' },
  { id: 'h47', category: 'hobby', title: 'Charcoal portrait swap', detail: 'Draw each other badly on purpose.' },
  { id: 'h48', category: 'hobby', title: 'Parkour / vault basics', detail: 'Public workshop or a tutorial on low walls only.' },
  { id: 'h49', category: 'hobby', title: 'Sewing-repair café', detail: 'Fix a hem together at a repair workshop.' },
  { id: 'h50', category: 'hobby', title: 'Drum-circle in the park', detail: 'Borrow a djembe or clap along.' },

  // 50 good deeds
  { id: 'g01', category: 'good_deed', title: 'Animal-shelter walk hour', detail: 'Walk dogs or sit with cats — ask the desk.' },
  { id: 'g02', category: 'good_deed', title: 'Beach or river cleanup', detail: 'Two bags, gloves, 45 minutes.' },
  { id: 'g03', category: 'good_deed', title: 'Blood-donation date', detail: 'If eligible — juice and biscuits after.' },
  { id: 'g04', category: 'good_deed', title: 'Cook a tray for a neighbor', detail: 'Simple pasta bake, knock and leave it.' },
  { id: 'g05', category: 'good_deed', title: 'Plant two saplings', detail: 'City tree-giveaway or community garden.' },
  { id: 'g06', category: 'good_deed', title: 'Food-bank sorting shift', detail: 'Two-hour volunteer slot together.' },
  { id: 'g07', category: 'good_deed', title: 'Write thank-you notes', detail: 'To a teacher, nurse, or bus driver — drop them off.' },
  { id: 'g08', category: 'good_deed', title: 'Elderly home visit hour', detail: 'Bring cards or just listen — call ahead.' },
  { id: 'g09', category: 'good_deed', title: 'Lost-and-found poster walk', detail: 'Help a local pet poster get more eyes.' },
  { id: 'g10', category: 'good_deed', title: 'Little Free Library restock', detail: 'Leave two books you actually liked.' },
  { id: 'g11', category: 'good_deed', title: 'Park litter-pick', detail: 'Grabbers if you have them, bags if not.' },
  { id: 'g12', category: 'good_deed', title: 'Pay-it-forward coffee', detail: 'Leave one extra drink for the next person.' },
  { id: 'g13', category: 'good_deed', title: 'Community fridge drop', detail: 'Bag of rice, canned veg, nothing fancy.' },
  { id: 'g14', category: 'good_deed', title: 'Mentor a homework hour', detail: 'Library homework-help table.' },
  { id: 'g15', category: 'good_deed', title: 'Knit or fold hats for shelter', detail: 'Even two hats counts.' },
  { id: 'g16', category: 'good_deed', title: 'Help at a jumble sale', detail: 'Set up tables for a local cause.' },
  { id: 'g17', category: 'good_deed', title: 'Write letters for rights', detail: 'Amnesty / local NGO postcard table.' },
  { id: 'g18', category: 'good_deed', title: 'Water community planters', detail: 'Bring a bottle, revive a dry street box.' },
  { id: 'g19', category: 'good_deed', title: 'Donate unused clothes', detail: 'Sort a bag each, drop at a charity shop.' },
  { id: 'g20', category: 'good_deed', title: 'Read to kids hour', detail: 'Library story-time volunteer (if they take walk-ins).' },
  { id: 'g21', category: 'good_deed', title: 'Fix a public bench', detail: 'Report + wipe + a little sandpaper if allowed.' },
  { id: 'g22', category: 'good_deed', title: 'Soup-kitchen prep', detail: 'Peel potatoes, plate, smile.' },
  { id: 'g23', category: 'good_deed', title: 'Translate a flyer', detail: 'Help a local shop or NGO reach more people.' },
  { id: 'g24', category: 'good_deed', title: 'Pet-food pantry drop', detail: 'One bag of kibble to a rescue drop-box.' },
  { id: 'g25', category: 'good_deed', title: 'Visit a lonely neighbor', detail: 'Ask first, bring tea bags.' },
  { id: 'g26', category: 'good_deed', title: 'Seed-bomb a bare lot', detail: 'Native wildflower mix only, where legal.' },
  { id: 'g27', category: 'good_deed', title: 'Help at a charity run water table', detail: 'Two hours handing cups.' },
  { id: 'g28', category: 'good_deed', title: 'Record an audiobook chapter', detail: 'Librivox or local blind-service if they take volunteers.' },
  { id: 'g29', category: 'good_deed', title: 'Assemble hygiene kits', detail: 'Soap + toothbrush for a shelter.' },
  { id: 'g30', category: 'good_deed', title: 'Graffiti cleanup wall', detail: 'City volunteer paint-over day.' },
  { id: 'g31', category: 'good_deed', title: 'Pharmacy wellness booth together', detail: 'Volunteer at a community health table — one clips boards, one greets people.' },
  { id: 'g32', category: 'good_deed', title: 'Station welcome map hour', detail: 'Stand together near arrivals with a simple city map and point people the right way.' },
  { id: 'g33', category: 'good_deed', title: 'School-supply drive drop', detail: 'Notebooks and pens, nothing branded-luxury.' },
  { id: 'g34', category: 'good_deed', title: 'Warm-drink stall for night-shift workers', detail: 'Thermos of tea at a hospital entrance (ask security).' },
  { id: 'g35', category: 'good_deed', title: 'Help a café owner restock together', detail: 'Ask if you can wipe tables, refill napkins, and carry a box of cups as a pair for 20 minutes.' },
  { id: 'g36', category: 'good_deed', title: 'Cemetery flower tidy', detail: 'Pick up fallen stems, refill water pots.' },
  { id: 'g37', category: 'good_deed', title: 'Refugee welcome pack', detail: 'Through a local org — snacks and a transit map.' },
  { id: 'g38', category: 'good_deed', title: 'Beach toy library tidy', detail: 'If your city has one, restack and rinse.' },
  { id: 'g39', category: 'good_deed', title: 'Call a relative together', detail: 'Each of you calls someone who might be lonely — then debrief.' },
  { id: 'g40', category: 'good_deed', title: 'Library book-shelving hour', detail: 'Ask the desk; many need weekend help.' },
  { id: 'g41', category: 'good_deed', title: 'Bus-stop sit-with', detail: 'Sit with someone waiting who looks overwhelmed — if they want company.' },
  { id: 'g42', category: 'good_deed', title: 'Community compost drop', detail: 'Bring veg scraps to the neighborhood bin.' },
  { id: 'g43', category: 'good_deed', title: 'Make get-well cards', detail: 'Drop at a children’s ward reception (call first).' },
  { id: 'g44', category: 'good_deed', title: 'Help a market stall pack down', detail: 'Ask a vendor at closing — boxes and broom, side by side.' },
  { id: 'g45', category: 'good_deed', title: 'Water-bowl for street dogs', detail: 'Where it’s common and safe — refill a bowl together.' },
  { id: 'g46', category: 'good_deed', title: 'Tutor one math sheet', detail: 'Café table, one student via a local group — you both help.' },
  { id: 'g47', category: 'good_deed', title: 'Blanket wash for shelter', detail: 'Laundromat + drop-off as a team.' },
  { id: 'g48', category: 'good_deed', title: 'Public piano singalong', detail: 'If your station has one, play a simple tune for passers-by.' },
  { id: 'g49', category: 'good_deed', title: 'Help at a blood-drive check-in', detail: 'Clipboards and smiles — take turns greeting donors.' },
  { id: 'g50', category: 'good_deed', title: 'Thank a night cleaner', detail: 'Bring a pastry to the person emptying bins — then leave them in peace.' },

  // 50 affordable eating / drinking / fast-food firsts (not expensive restaurants)
  { id: 'd01', category: 'date', title: 'Taco-truck firsts', detail: 'Order two things neither of you has tried.' },
  { id: 'd02', category: 'date', title: 'Bubble-tea flight', detail: 'Share two cheap cups, rank the pearls.' },
  { id: 'd03', category: 'date', title: 'Food-court crawl', detail: 'Three tiny orders, one mall, stay under a set budget.' },
  { id: 'd04', category: 'date', title: 'New ramen counter', detail: 'The busy cheap bowl, not the tasting menu.' },
  { id: 'd05', category: 'date', title: 'Dumpling window', detail: 'Steamers to-go, eat on a bench.' },
  { id: 'd06', category: 'date', title: 'Night-market stick food', detail: 'Skewers and one shared drink.' },
  { id: 'd07', category: 'date', title: 'Bakery crawl', detail: 'One pastry each from two shops you’ve never entered.' },
  { id: 'd08', category: 'date', title: 'Smoothie dare', detail: 'Let the other pick a weird combo.' },
  { id: 'd09', category: 'date', title: 'Döner / gyro first', detail: 'If you always skip it — this is the night.' },
  { id: 'd10', category: 'date', title: 'Falafel wrap bench', detail: 'Street counter, tahini on everything.' },
  { id: 'd11', category: 'date', title: 'Churro stand', detail: 'One order, extra cinnamon, walk and talk.' },
  { id: 'd12', category: 'date', title: 'New pizza-by-the-slice', detail: 'The fluorescent place, not the trattoria.' },
  { id: 'd13', category: 'date', title: 'Build-a-bowl yogurt bar', detail: 'Pick toppings for each other, sit outside, and trade tastes.' },
  { id: 'd14', category: 'date', title: 'Vietnamese bánh mì', detail: 'The tiny shop with the line.' },
  { id: 'd15', category: 'date', title: 'Arepa or pupusa stand', detail: 'If you’ve never had one, start here.' },
  { id: 'd16', category: 'date', title: 'Kebab + ayran', detail: 'Late, cheap, sit on the curb if that’s the vibe.' },
  { id: 'd17', category: 'date', title: 'New bubble waffle', detail: 'Dessert-first date, walk it off.' },
  { id: 'd18', category: 'date', title: 'Convenience-store picnic', detail: 'Onigiri, canned coffee, park bench.' },
  { id: 'd19', category: 'date', title: 'Empanada two-pack', detail: 'Compare fillings on a plaza.' },
  { id: 'd20', category: 'date', title: 'Pho steam window', detail: 'Weekday lunch bowls, extra herbs.' },
  { id: 'd21', category: 'date', title: 'New fried-chicken spot', detail: 'The one with the glowing sign, not a chain if you can help it.' },
  { id: 'd22', category: 'date', title: 'Matcha or horchata first', detail: 'Pick the drink you’ve been skipping.' },
  { id: 'd23', category: 'date', title: 'Crepe truck', detail: 'Savory then sweet, split both.' },
  { id: 'd24', category: 'date', title: 'Pretzel + mustard walk', detail: 'Station bakery, keep moving.' },
  { id: 'd25', category: 'date', title: 'New juice-bar shot', detail: 'Ginger or wheatgrass — survive together.' },
  { id: 'd26', category: 'date', title: 'Samosa + chai stall', detail: 'Stand-up counter, two rupees/euros of joy.' },
  { id: 'd27', category: 'date', title: 'Elote / grilled-corn cart', detail: 'Messy, napkins, laugh.' },
  { id: 'd28', category: 'date', title: 'New poke or rice-bowl takeaway', detail: 'Cheap lunch counter, eat outside.' },
  { id: 'd29', category: 'date', title: 'Gelato vs sorbet duel', detail: 'One scoop each of a flavor you’ve never ordered.' },
  { id: 'd30', category: 'date', title: 'Bao bun window', detail: 'Two baos, one shared soda.' },
  { id: 'd31', category: 'date', title: 'Turkish gözleme stand', detail: 'Watch it cook, split it hot.' },
  { id: 'd32', category: 'date', title: 'New poke of tapas from a bar counter', detail: 'One pincho each, standing — not a sit-down bill.' },
  { id: 'd33', category: 'date', title: 'Milkshake diner booth', detail: 'The fluorescent place with paper hats if they have them.' },
  { id: 'd34', category: 'date', title: 'Sushi-train lunch', detail: 'Cheap conveyor, skip the premium plates.' },
  { id: 'd35', category: 'date', title: 'New empanada vs pastel duel', detail: 'Street bakery, pick a winner.' },
  { id: 'd36', category: 'date', title: 'Agua fresca + tostada', detail: 'Market stall, plastic chairs.' },
  { id: 'd37', category: 'date', title: 'Waffle-and-walk', detail: 'Street waffle, powdered sugar everywhere.' },
  { id: 'd38', category: 'date', title: 'New shawarma wrap', detail: 'If you always do burgers, switch tonight.' },
  { id: 'd39', category: 'date', title: 'Porridge or congee breakfast', detail: 'The 7am window neither of you has tried.' },
  { id: 'd40', category: 'date', title: 'Churro vs youtiao', detail: 'Two fried-dough cultures, one park bench.' },
  { id: 'd41', category: 'date', title: 'New iced-coffee chain you’ve avoided', detail: 'Order the weird seasonal, split it.' },
  { id: 'd42', category: 'date', title: 'Pierogi takeaway', detail: 'Plastic box, sour cream, steps of a church.' },
  { id: 'd43', category: 'date', title: 'Rotisserie-chicken window', detail: 'Half a bird, bread, picnic table.' },
  { id: 'd44', category: 'date', title: 'New bubble-tea + street corn', detail: 'Two carts, one walk.' },
  { id: 'd45', category: 'date', title: 'Kati roll or Frankie', detail: 'The midnight counter.' },
  { id: 'd46', category: 'date', title: 'Pani puri / golgappa stand', detail: 'If it’s in your city and you’ve never queued — queue.' },
  { id: 'd47', category: 'date', title: 'New slush or granita', detail: 'Cup each, sit on a fountain edge.' },
  { id: 'd48', category: 'date', title: 'Toastie shop you’ve walked past', detail: 'The one by the station.' },
  { id: 'd49', category: 'date', title: 'Ceviche cup from a market', detail: 'Plastic cup, lime, standing.' },
  { id: 'd50', category: 'date', title: 'New soft-serve swirl', detail: 'The park kiosk, two flavors twisted.' },

  // 50 more creative / hidden-talent dates (cheap, not fancy restaurants)
  { id: 't01', category: 'hobby', title: 'Hidden talent swap', detail: 'Each teaches a 10-minute skill the other never tried.' },
  { id: 't02', category: 'hobby', title: 'Beatbox vs clap battle', detail: 'Phone mic off — just rhythm on a bench.' },
  { id: 't03', category: 'hobby', title: 'Magic trick teach-back', detail: 'Learn one card trick from a free video, perform it.' },
  { id: 't04', category: 'hobby', title: 'Improv yes-and walk', detail: 'Make up a story together for 20 minutes while walking.' },
  { id: 't05', category: 'hobby', title: 'Voice-note radio show', detail: 'Record a 3-minute fake radio segment about your day.' },
  { id: 't06', category: 'hobby', title: 'Hand-letter a menu', detail: 'Invent a fake café menu with terrible puns.' },
  { id: 't07', category: 'hobby', title: 'Shadow-puppet wall', detail: 'Phone flashlight, invent characters on a wall.' },
  { id: 't08', category: 'hobby', title: 'Secret handshake lab', detail: 'Design a handshake you both remember next week.' },
  { id: 't09', category: 'hobby', title: 'Whistle-tune quiz', detail: 'Whistle a song; other guesses.' },
  { id: 't10', category: 'hobby', title: 'One-minute stand-up', detail: 'Each tells one true awkward story, timed.' },
  { id: 't11', category: 'hobby', title: 'Blindfolded snack ID', detail: 'Cheap snacks, guess flavors without looking.' },
  { id: 't12', category: 'hobby', title: 'Photo scavenger list', detail: '10 free prompts: yellow door, funny sign, twin shoes…' },
  { id: 't13', category: 'hobby', title: 'Accent café', detail: 'Order in a silly accent (kindly) then drop it.' },
  { id: 't14', category: 'hobby', title: 'Build a tiny cardboard city', detail: 'Scrap paper + tape from a stationery shop.' },
  { id: 't15', category: 'hobby', title: 'Dance-off with one move', detail: 'Invent a signature move; teach it.' },
  { id: 't16', category: 'hobby', title: 'Rhyme battle (clean)', detail: 'Four bars each about the street you’re on.' },
  { id: 't17', category: 'hobby', title: 'Map doodle future trip', detail: 'Draw a dream day-trip on a napkin.' },
  { id: 't18', category: 'hobby', title: 'Mime a job interview', detail: 'Guess the job — no talking for 60 seconds.' },
  { id: 't19', category: 'hobby', title: 'Coin-spin science', detail: 'Whose coin lasts longer — keep stats.' },
  { id: 't20', category: 'hobby', title: 'Compliment scavenger', detail: 'Give three sincere compliments to strangers (or each other).' },
  { id: 't21', category: 'hobby', title: 'Learn a knot', detail: 'Bowline or clove hitch from a free diagram.' },
  { id: 't22', category: 'hobby', title: 'Silent film stare', detail: 'Watch a free short with sound off; narrate it.' },
  { id: 't23', category: 'hobby', title: 'Pocket museum', detail: 'Collect 5 tiny found objects; curate on a bench.' },
  { id: 't24', category: 'hobby', title: 'Two-song playlist duel', detail: 'Each picks two free tracks; rank them.' },
  { id: 't25', category: 'hobby', title: 'Balancing contest', detail: 'Stand on one foot; loser buys fries.' },
  { id: 't26', category: 'hobby', title: 'Story dice with coins', detail: 'Flip coins to invent plot twists.' },
  { id: 't27', category: 'hobby', title: 'Window shopping fashion show', detail: 'Style a free “look” using shop windows only.' },
  { id: 't28', category: 'hobby', title: 'Tongue-twister warm-up', detail: 'Race three classic ones.' },
  { id: 't29', category: 'hobby', title: 'Build a meme IRL', detail: 'Pose one meme; take the photo.' },
  { id: 't30', category: 'hobby', title: 'Guess my childhood snack', detail: 'Describe without naming; winner picks next stop.' },
  { id: 't31', category: 'hobby', title: 'Paper airplane runway', detail: 'Fold two planes; longest flight wins.' },
  { id: 't32', category: 'hobby', title: 'Human playlist tags', detail: 'Give each other three song-genre nicknames.' },
  { id: 't33', category: 'hobby', title: 'Speed sketch strangers (kind)', detail: 'Draw backs of benches — no faces without consent.' },
  { id: 't34', category: 'hobby', title: 'Memory palace tour', detail: 'Teach a memory trick using the block you’re on.' },
  { id: 't35', category: 'hobby', title: 'Fake tour guide', detail: 'Invent history for a statue for 5 minutes.' },
  { id: 't36', category: 'hobby', title: 'Breathwork tryout', detail: 'Box breathing together for 4 minutes.' },
  { id: 't37', category: 'hobby', title: 'One-ingredient cook-off talk', detail: 'Plan a meal using only eggs or only potatoes.' },
  { id: 't38', category: 'hobby', title: 'Shoe-lace speed race', detail: 'Untie and retie — ridiculous timer.' },
  { id: 't39', category: 'hobby', title: 'Name that smell walk', detail: 'Bakeries, rain, parks — journal three notes.' },
  { id: 't40', category: 'hobby', title: 'Two truths one dream', detail: 'Classic game but one “lie” is a future dream.' },
  { id: 't41', category: 'hobby', title: 'Sticker swap art', detail: 'Cheap stickers; decorate a shared postcard.' },
  { id: 't42', category: 'hobby', title: 'Echo clap patterns', detail: 'Call-and-response rhythms until synced.' },
  { id: 't43', category: 'hobby', title: 'Budget billionaire plan', detail: 'If you had €20 for a perfect day — plan it aloud.' },
  { id: 't44', category: 'hobby', title: 'Invisible orchestra', detail: 'Conduct an imaginary symphony on the pier.' },
  { id: 't45', category: 'hobby', title: 'Learn three signs', detail: 'Basic ASL/BSL phrases from a free chart.' },
  { id: 't46', category: 'hobby', title: 'Cloud taxonomy', detail: 'Name cloud shapes; invent Latin jokes.' },
  { id: 't47', category: 'hobby', title: 'Time-capsule note', detail: 'Write notes to open in 30 days.' },
  { id: 't48', category: 'hobby', title: 'Footpath fashion runway', detail: 'Walk like a runway; score kindness not looks.' },
  { id: 't49', category: 'hobby', title: 'Reverse sightseeing', detail: 'Look up only (buildings, birds) for 10 minutes.' },
  { id: 't50', category: 'hobby', title: 'Teach me your weird talent', detail: 'Knuckle crack rhythm, eyebrow raise, whistle — show & teach.' },
];

export function validLookingFor(ids: string[] | undefined | null): string[] {
  if (!Array.isArray(ids)) return [];
  const allow = new Set(LOOKING_FOR_OPTIONS.map((o) => o.id));
  return [...new Set(ids.filter((id) => allow.has(id)))];
}

const DISCOVER_FROM_DATE: Record<string, Array<'dating' | 'casual' | 'friends' | 'serious'>> = {
  serious_relationship: ['serious'],
  marriage_minded: ['serious'],
  exclusive_dating: ['serious'],
  life_partner: ['serious'],
  long_term_slow: ['serious'],
  casual_dating: ['dating', 'casual'],
  short_term_fun: ['casual'],
  open_to_anything: ['dating', 'casual'],
  see_where_it_goes: ['dating'],
  friends_first: ['friends'],
  activity_partner: ['friends'],
  travel_companion: ['friends'],
};

export function toDiscoverLookingFor(ids: string[]): Array<'dating' | 'casual' | 'friends' | 'serious'> {
  const out = new Set<'dating' | 'casual' | 'friends' | 'serious'>();
  for (const id of validLookingFor(ids)) {
    for (const v of DISCOVER_FROM_DATE[id] || []) out.add(v);
  }
  if (!out.size) out.add('dating');
  return [...out];
}

export function fromDiscoverLookingFor(old: string[] | undefined | null): string[] {
  if (!Array.isArray(old) || !old.length) return [];
  const out: string[] = [];
  if (old.includes('serious')) out.push('serious_relationship');
  if (old.includes('casual')) out.push('casual_dating');
  if (old.includes('friends')) out.push('friends_first');
  if (old.includes('dating') && !old.includes('casual') && !old.includes('serious')) out.push('see_where_it_goes');
  return validLookingFor(out);
}

export function getIdeaById(id: string): DateIdea | undefined {
  return DATE_IDEAS.find((d) => d.id === id);
}

export function ideasByCategory(category: DateIdea['category']): DateIdea[] {
  return DATE_IDEAS.filter((d) => d.category === category);
}
