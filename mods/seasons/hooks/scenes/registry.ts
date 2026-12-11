// Every scene, in the order they take turns within a season.
// Each scene lives in its own folder: band.tsx (terminal) and backdrop.ts (desktop).
import * as villageBand from './village/band'
import * as villageBackdrop from './village/backdrop'
import * as livingRoomBand from './living-room/band'
import * as livingRoomBackdrop from './living-room/backdrop'
import * as workshopBand from './workshop/band'
import * as workshopBackdrop from './workshop/backdrop'
import * as marketBand from './market/band'
import * as marketBackdrop from './market/backdrop'
import * as sleighRideBand from './sleigh-ride/band'
import * as sleighRideBackdrop from './sleigh-ride/backdrop'
import * as sleighHangarBand from './sleigh-hangar/band'
import * as sleighHangarBackdrop from './sleigh-hangar/backdrop'
import * as fireworksBand from './fireworks/band'
import * as fireworksBackdrop from './fireworks/backdrop'
import * as silvesterDinnerBand from './silvester-dinner/band'
import * as silvesterDinnerBackdrop from './silvester-dinner/backdrop'
import * as countdownBand from './countdown/band'
import * as countdownBackdrop from './countdown/backdrop'
import * as rooftopPartyBand from './rooftop-party/band'
import * as rooftopPartyBackdrop from './rooftop-party/backdrop'
import * as neujahrMorningBand from './neujahr-morning/band'
import * as neujahrMorningBackdrop from './neujahr-morning/backdrop'
import * as dreiKoenigeBand from './drei-koenige/band'
import * as dreiKoenigeBackdrop from './drei-koenige/backdrop'
import * as skiingBand from './skiing/band'
import * as skiingBackdrop from './skiing/backdrop'
import * as iceSkatingBand from './ice-skating/band'
import * as iceSkatingBackdrop from './ice-skating/backdrop'
import * as sleddingBand from './sledding/band'
import * as sleddingBackdrop from './sledding/backdrop'
import * as cozyHutBand from './cozy-hut/band'
import * as cozyHutBackdrop from './cozy-hut/backdrop'
import * as pumpkinPatchBand from './pumpkin-patch/band'
import * as pumpkinPatchBackdrop from './pumpkin-patch/backdrop'
import * as hauntedHouseBand from './haunted-house/band'
import * as hauntedHouseBackdrop from './haunted-house/backdrop'
import * as trickOrTreatBand from './trick-or-treat/band'
import * as trickOrTreatBackdrop from './trick-or-treat/backdrop'
import * as witchMoonBand from './witch-moon/band'
import * as witchMoonBackdrop from './witch-moon/backdrop'
import * as birthdayCakeBand from './birthday-cake/band'
import * as birthdayCakeBackdrop from './birthday-cake/backdrop'
import * as birthdayPartyBand from './birthday-party/band'
import * as birthdayPartyBackdrop from './birthday-party/backdrop'
import * as birthdayPresentsBand from './birthday-presents/band'
import * as birthdayPresentsBackdrop from './birthday-presents/backdrop'
import * as birthdayBannerBand from './birthday-banner/band'
import * as birthdayBannerBackdrop from './birthday-banner/backdrop'
import * as faschingParadeBand from './fasching-parade/band'
import * as faschingParadeBackdrop from './fasching-parade/backdrop'
import * as faschingKrapfenBand from './fasching-krapfen/band'
import * as faschingKrapfenBackdrop from './fasching-krapfen/backdrop'
import * as windySpringBand from './windy-spring/band'
import * as windySpringBackdrop from './windy-spring/backdrop'
import * as aprilShowersBand from './april-showers/band'
import * as aprilShowersBackdrop from './april-showers/backdrop'
import * as crocusParkBand from './crocus-park/band'
import * as crocusParkBackdrop from './crocus-park/backdrop'
import * as easterEggHuntBand from './easter-egg-hunt/band'
import * as easterEggHuntBackdrop from './easter-egg-hunt/backdrop'
import * as palmbuschenBand from './palmbuschen/band'
import * as palmbuschenBackdrop from './palmbuschen/backdrop'
import * as osterfeuerBand from './osterfeuer/band'
import * as osterfeuerBackdrop from './osterfeuer/backdrop'
import * as maibaumBand from './maibaum/band'
import * as maibaumBackdrop from './maibaum/backdrop'
import * as beeMeadowBand from './bee-meadow/band'
import * as beeMeadowBackdrop from './bee-meadow/backdrop'
import * as thunderstormBand from './thunderstorm/band'
import * as thunderstormBackdrop from './thunderstorm/backdrop'
import * as lakeSwimBand from './lake-swim/band'
import * as lakeSwimBackdrop from './lake-swim/backdrop'
import * as heurigerBand from './heuriger/band'
import * as heurigerBackdrop from './heuriger/backdrop'
import * as alpineHikeBand from './alpine-hike/band'
import * as alpineHikeBackdrop from './alpine-hike/backdrop'
import * as perseidsBand from './perseids/band'
import * as perseidsBackdrop from './perseids/backdrop'
import * as weinleseBand from './weinlese/band'
import * as weinleseBackdrop from './weinlese/backdrop'
import * as almabtriebBand from './almabtrieb/band'
import * as almabtriebBackdrop from './almabtrieb/backdrop'
import * as goldenForestBand from './golden-forest/band'
import * as goldenForestBackdrop from './golden-forest/backdrop'
import * as rainyOctoberBand from './rainy-october/band'
import * as rainyOctoberBackdrop from './rainy-october/backdrop'
import * as windyLeavesBand from './windy-leaves/band'
import * as windyLeavesBackdrop from './windy-leaves/backdrop'
import * as foggyForestBand from './foggy-forest/band'
import * as foggyForestBackdrop from './foggy-forest/backdrop'
import * as cafeRainBand from './cafe-rain/band'
import * as cafeRainBackdrop from './cafe-rain/backdrop'
import * as martiniBand from './martini/band'
import * as martiniBackdrop from './martini/backdrop'
import type { Backdrop, Band, Season } from './types'

export type Scene = { id: string; title: string; seasons: readonly Season[]; band: Band; backdrop: Backdrop; alt: string }

export const SCENES: readonly Scene[] = [
  { id: 'village', title: "Snowy village", seasons: ['advent', 'drei-koenige'], band: villageBand.band, backdrop: villageBackdrop.backdrop, alt: villageBackdrop.alt },
  { id: 'living-room', title: "Cozy living room", seasons: ['advent'], band: livingRoomBand.band, backdrop: livingRoomBackdrop.backdrop, alt: livingRoomBackdrop.alt },
  { id: 'workshop', title: "Santa's workshop", seasons: ['advent'], band: workshopBand.band, backdrop: workshopBackdrop.backdrop, alt: workshopBackdrop.alt },
  { id: 'market', title: "Christmas market", seasons: ['advent'], band: marketBand.band, backdrop: marketBackdrop.backdrop, alt: marketBackdrop.alt },
  { id: 'sleigh-ride', title: "Sleigh ride over the rooftops", seasons: ['advent'], band: sleighRideBand.band, backdrop: sleighRideBackdrop.backdrop, alt: sleighRideBackdrop.alt },
  { id: 'sleigh-hangar', title: "Sleigh hangar", seasons: ['advent'], band: sleighHangarBand.band, backdrop: sleighHangarBackdrop.backdrop, alt: sleighHangarBackdrop.alt },
  { id: 'fireworks', title: "New Year fireworks", seasons: ['silvester'], band: fireworksBand.band, backdrop: fireworksBackdrop.backdrop, alt: fireworksBackdrop.alt },
  { id: 'silvester-dinner', title: "Silvester dinner", seasons: ['silvester'], band: silvesterDinnerBand.band, backdrop: silvesterDinnerBackdrop.backdrop, alt: silvesterDinnerBackdrop.alt },
  { id: 'countdown', title: "Countdown on the town square", seasons: ['silvester'], band: countdownBand.band, backdrop: countdownBackdrop.backdrop, alt: countdownBackdrop.alt },
  { id: 'rooftop-party', title: "Rooftop party", seasons: ['silvester'], band: rooftopPartyBand.band, backdrop: rooftopPartyBackdrop.backdrop, alt: rooftopPartyBackdrop.alt },
  { id: 'neujahr-morning', title: "New Year's morning", seasons: ['silvester'], band: neujahrMorningBand.band, backdrop: neujahrMorningBackdrop.backdrop, alt: neujahrMorningBackdrop.alt },
  { id: 'drei-koenige', title: "Heilige Drei Könige", seasons: ['drei-koenige'], band: dreiKoenigeBand.band, backdrop: dreiKoenigeBackdrop.backdrop, alt: dreiKoenigeBackdrop.alt },
  { id: 'skiing', title: "Skiing", seasons: ['winter'], band: skiingBand.band, backdrop: skiingBackdrop.backdrop, alt: skiingBackdrop.alt },
  { id: 'ice-skating', title: "Ice skating", seasons: ['winter'], band: iceSkatingBand.band, backdrop: iceSkatingBackdrop.backdrop, alt: iceSkatingBackdrop.alt },
  { id: 'sledding', title: "Sledding", seasons: ['winter'], band: sleddingBand.band, backdrop: sleddingBackdrop.backdrop, alt: sleddingBackdrop.alt },
  { id: 'cozy-hut', title: "Cozy mountain hut", seasons: ['winter'], band: cozyHutBand.band, backdrop: cozyHutBackdrop.backdrop, alt: cozyHutBackdrop.alt },
  { id: 'pumpkin-patch', title: "Pumpkin patch", seasons: ['halloween'], band: pumpkinPatchBand.band, backdrop: pumpkinPatchBackdrop.backdrop, alt: pumpkinPatchBackdrop.alt },
  { id: 'haunted-house', title: "Haunted house", seasons: ['halloween'], band: hauntedHouseBand.band, backdrop: hauntedHouseBackdrop.backdrop, alt: hauntedHouseBackdrop.alt },
  { id: 'trick-or-treat', title: "Trick or treat", seasons: ['halloween'], band: trickOrTreatBand.band, backdrop: trickOrTreatBackdrop.backdrop, alt: trickOrTreatBackdrop.alt },
  { id: 'witch-moon', title: "Witch over the moon", seasons: ['halloween'], band: witchMoonBand.band, backdrop: witchMoonBackdrop.backdrop, alt: witchMoonBackdrop.alt },
  { id: 'birthday-cake', title: "Birthday cake", seasons: ['birthday'], band: birthdayCakeBand.band, backdrop: birthdayCakeBackdrop.backdrop, alt: birthdayCakeBackdrop.alt },
  { id: 'birthday-party', title: "Birthday party", seasons: ['birthday'], band: birthdayPartyBand.band, backdrop: birthdayPartyBackdrop.backdrop, alt: birthdayPartyBackdrop.alt },
  { id: 'birthday-presents', title: "Birthday presents", seasons: ['birthday'], band: birthdayPresentsBand.band, backdrop: birthdayPresentsBackdrop.backdrop, alt: birthdayPresentsBackdrop.alt },
  { id: 'birthday-banner', title: "Happy Birthday banner", seasons: ['birthday'], band: birthdayBannerBand.band, backdrop: birthdayBannerBackdrop.backdrop, alt: birthdayBannerBackdrop.alt },
  { id: 'fasching-parade', title: "Fasching parade", seasons: ['fasching'], band: faschingParadeBand.band, backdrop: faschingParadeBackdrop.backdrop, alt: faschingParadeBackdrop.alt },
  { id: 'fasching-krapfen', title: "Krapfen bakery", seasons: ['fasching'], band: faschingKrapfenBand.band, backdrop: faschingKrapfenBackdrop.backdrop, alt: faschingKrapfenBackdrop.alt },
  { id: 'windy-spring', title: "Windy spring day", seasons: ['spring'], band: windySpringBand.band, backdrop: windySpringBackdrop.backdrop, alt: windySpringBackdrop.alt },
  { id: 'april-showers', title: "April showers", seasons: ['spring'], band: aprilShowersBand.band, backdrop: aprilShowersBackdrop.backdrop, alt: aprilShowersBackdrop.alt },
  { id: 'crocus-park', title: "Crocuses in the park", seasons: ['spring'], band: crocusParkBand.band, backdrop: crocusParkBackdrop.backdrop, alt: crocusParkBackdrop.alt },
  { id: 'easter-egg-hunt', title: "Easter egg hunt", seasons: ['easter'], band: easterEggHuntBand.band, backdrop: easterEggHuntBackdrop.backdrop, alt: easterEggHuntBackdrop.alt },
  { id: 'palmbuschen', title: "Palmbuschen", seasons: ['easter'], band: palmbuschenBand.band, backdrop: palmbuschenBackdrop.backdrop, alt: palmbuschenBackdrop.alt },
  { id: 'osterfeuer', title: "Osterfeuer", seasons: ['easter'], band: osterfeuerBand.band, backdrop: osterfeuerBackdrop.backdrop, alt: osterfeuerBackdrop.alt },
  { id: 'maibaum', title: "Maibaum", seasons: ['late-spring'], band: maibaumBand.band, backdrop: maibaumBackdrop.backdrop, alt: maibaumBackdrop.alt },
  { id: 'bee-meadow', title: "Bee meadow", seasons: ['late-spring'], band: beeMeadowBand.band, backdrop: beeMeadowBackdrop.backdrop, alt: beeMeadowBackdrop.alt },
  { id: 'thunderstorm', title: "Summer thunderstorm", seasons: ['late-spring'], band: thunderstormBand.band, backdrop: thunderstormBackdrop.backdrop, alt: thunderstormBackdrop.alt },
  { id: 'lake-swim', title: "Lake swimming", seasons: ['summer'], band: lakeSwimBand.band, backdrop: lakeSwimBackdrop.backdrop, alt: lakeSwimBackdrop.alt },
  { id: 'heuriger', title: "Heuriger evening", seasons: ['summer'], band: heurigerBand.band, backdrop: heurigerBackdrop.backdrop, alt: heurigerBackdrop.alt },
  { id: 'alpine-hike', title: "Alpine hike", seasons: ['summer'], band: alpineHikeBand.band, backdrop: alpineHikeBackdrop.backdrop, alt: alpineHikeBackdrop.alt },
  { id: 'perseids', title: "Perseids night", seasons: ['summer'], band: perseidsBand.band, backdrop: perseidsBackdrop.backdrop, alt: perseidsBackdrop.alt },
  { id: 'weinlese', title: "Weinlese", seasons: ['early-autumn'], band: weinleseBand.band, backdrop: weinleseBackdrop.backdrop, alt: weinleseBackdrop.alt },
  { id: 'almabtrieb', title: "Almabtrieb", seasons: ['early-autumn'], band: almabtriebBand.band, backdrop: almabtriebBackdrop.backdrop, alt: almabtriebBackdrop.alt },
  { id: 'golden-forest', title: "Golden forest", seasons: ['early-autumn'], band: goldenForestBand.band, backdrop: goldenForestBackdrop.backdrop, alt: goldenForestBackdrop.alt },
  { id: 'rainy-october', title: "Rainy October day", seasons: ['rainy-autumn'], band: rainyOctoberBand.band, backdrop: rainyOctoberBackdrop.backdrop, alt: rainyOctoberBackdrop.alt },
  { id: 'windy-leaves', title: "Windy autumn day", seasons: ['rainy-autumn'], band: windyLeavesBand.band, backdrop: windyLeavesBackdrop.backdrop, alt: windyLeavesBackdrop.alt },
  { id: 'foggy-forest', title: "Foggy forest", seasons: ['rainy-autumn'], band: foggyForestBand.band, backdrop: foggyForestBackdrop.backdrop, alt: foggyForestBackdrop.alt },
  { id: 'cafe-rain', title: "Café in the rain", seasons: ['rainy-autumn'], band: cafeRainBand.band, backdrop: cafeRainBackdrop.backdrop, alt: cafeRainBackdrop.alt },
  { id: 'martini', title: "Martini", seasons: ['rainy-autumn'], band: martiniBand.band, backdrop: martiniBackdrop.backdrop, alt: martiniBackdrop.alt },
]

// The scene with this id, or the village.
export const sceneById = (id: unknown): Scene => SCENES.find(scene => scene.id === id) ?? (SCENES[0] as Scene)
