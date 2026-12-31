// Shared presentation-only names; source identities and recorded names stay intact.
// UK usage: BTO BirdFacts alphabetical UK species list, checked 31 Dec 2026.
// https://www.bto.org/learn/about-birds/birdfacts/about-birdfacts/alphabetical-list-regularly-occurring-uk-bird-species
// Rock Dove/Feral Pigeon and Pied/White Wagtail deliberately retain both forms
// because species-level records do not distinguish wild or domestic forms/subspecies.
(function(){
 const names=Object.freeze({
  'Riparia riparia':'Sand Martin','Hirundo rustica':'Swallow','Bombycilla garrulus':'Waxwing',
  'Buteo buteo':'Buzzard','Fringilla coelebs':'Chaffinch','Phylloscopus collybita':'Chiffchaff','Cuculus canorus':'Cuckoo',
  'Regulus ignicapilla':'Firecrest','Bucephala clangula':'Goldeneye','Locustella naevia':'Grasshopper Warbler',
  'Alcedo atthis':'Kingfisher','Uria aalge':'Guillemot','Luscinia megarhynchos':'Nightingale',
  'Aythya ferina':'Pochard','Corvus corax':'Raven','Tringa totanus':'Redshank','Phoenicurus phoenicurus':'Redstart',
  'Acrocephalus scirpaceus':'Reed Warbler','Tadorna tadorna':'Shelduck','Gallinago gallinago':'Snipe','Apus apus':'Swift',
  'Columba palumbus':'Woodpigeon','Botaurus stellaris':'Bittern','Turdus merula':'Blackbird','Sylvia atricapilla':'Blackcap',
  'Cyanistes caeruleus':'Blue Tit','Pyrrhula pyrrhula':'Bullfinch','Streptopelia decaocto':'Collared Dove','Fulica atra':'Coot',
  'Picus viridis':'Green Woodpecker','Falco subbuteo':'Hobby','Coloeus monedula':'Jackdaw','Garrulus glandarius':'Jay',
  'Falco tinnunculus':'Kestrel','Linaria cannabina':'Linnet','Pica pica':'Magpie','Gallinula chloropus':'Moorhen',
  'Sitta europaea':'Nuthatch','Haematopus ostralegus':'Oystercatcher','Spinus spinus':'Siskin','Alauda arvensis':'Skylark',
  'Accipiter nisus':'Sparrowhawk','Mareca penelope':'Wigeon','Scolopax rusticola':'Woodcock','Troglodytes troglodytes':'Wren',
  'Carduelis carduelis':'Goldfinch','Chloris chloris':'Greenfinch','Larus argentatus':'Herring Gull',
  'Ficedula hypoleuca':'Pied Flycatcher','Erithacus rubecula':'Robin','Sturnus vulgaris':'Starling','Saxicola rubicola':'Stonechat',
  'Ardea cinerea':'Grey Heron','Motacilla cinerea':'Grey Wagtail','Anser anser':'Greylag Goose','Phalacrocorax carbo':'Cormorant',
  'Lanius excubitor':'Great Grey Shrike','Curruca communis':'Whitethroat','Anas crecca':'Teal',
  'Vanellus vanellus':'Lapwing','Spatula clypeata':'Shoveler','Oenanthe oenanthe':'Wheatear','Phasianus colchicus':'Pheasant',
  'Columba livia':'Rock Dove / Feral Pigeon','Psittacula krameri':'Ring-necked Parakeet',
  'Delichon urbicum':'House Martin','Circus aeruginosus':'Marsh Harrier','Motacilla flava':'Yellow Wagtail',
  'Motacilla alba':'Pied/White Wagtail','Loxia curvirostra':'Common Crossbill',
  'Larus argentatus x fuscus':'Herring Gull × Lesser Black-backed Gull (hybrid)',
  'Anser anser x Branta canadensis':'Greylag Goose × Canada Goose (hybrid)'
 });
 const extra=Object.freeze({'Motacilla alba':['Pied Wagtail','White Wagtail'],'Columba livia':['Rock Pigeon','Feral Pigeon','Rock Dove'],'Columba palumbus':['Wood Pigeon','Wood-Pigeon'],'Psittacula krameri':['Rose-ringed Parakeet']});
 const displayName=(name,latin='')=>Object.hasOwn(names,latin)?names[latin]:String(name??'').replace(/^(?:Eurasian|European)\s+/i,'').replace(/^Gray(?=\s)/i,'Grey');
 const aliases=(name,latin='')=>[...new Set([String(name??''),displayName(name,latin),...(Object.hasOwn(extra,latin)?extra[latin]:[])])];
 const searchText=(name,latin='')=>[...aliases(name,latin),latin].join(' ').toLocaleLowerCase('en-GB');
 globalThis.HFBirdNames=Object.freeze({displayName,aliases,searchText});
})();
