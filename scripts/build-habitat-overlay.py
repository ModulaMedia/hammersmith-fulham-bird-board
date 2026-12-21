#!/usr/bin/env python3
"""Render a static, borough-clipped Web Mercator habitat overlay.
Inputs: Natural England Living England 2022–23 Zone 10 GeoJSON queried
for Medium/High/Very High reliability woodland, grassland, scrub, fen and
water; authoritative Planning Data H&F boundary entity 8600296.
Requires Shapely. No network, AI services or daily jobs after publication.
"""
import collections, json, math, pathlib, sys
from shapely import make_valid, union_all
from shapely.geometry import shape

src_path, boundary_path = sys.argv[1:3]
root = pathlib.Path(__file__).resolve().parents[1]
boundary = make_valid(shape(json.load(open(boundary_path))['geometry']))
features = json.load(open(src_path))['features']
styles = {
    'woodland': ('Woodland', '#28634c'),
    'grassland': ('Grassland', '#91b452'),
    'scrub': ('Scrub', '#b48b43'),
    'marsh': ('Fen, marsh and swamp', '#8b67a9'),
    'water': ('Water', '#3c8ab8'),
}
classes = {
    'Broadleaved, Mixed and Yew Woodland':'woodland',
    'Improved and Semi-Improved Grassland':'grassland',
    'Unimproved Grassland':'grassland',
    'Scrub':'scrub','Fen, Marsh and Swamp':'marsh','Water':'water',
}
groups = collections.defaultdict(list)
counts = collections.Counter()
for feature in features:
    p = feature['properties']
    reliability = p.get('Relblty')
    category = classes.get(p.get('Prmry_H'))
    if category is None or reliability not in ('Medium','High','Very High'): continue
    geo = make_valid(shape(feature['geometry'])).intersection(boundary)
    if geo.is_empty or geo.area <= 0: continue
    confidence = 'medium' if reliability == 'Medium' else 'high'
    groups[(category,confidence)].append(geo)
    counts[(category,confidence)] += 1
w,s,e,n = boundary.bounds
merc_y = lambda lat: math.log(math.tan(math.pi/4 + math.radians(lat)/2))
left,right = math.radians(w),math.radians(e)
bottom,top = merc_y(s),merc_y(n)
width = 1000
height = round(width*(top-bottom)/(right-left),3)
def project(lon,lat):
    return ((math.radians(lon)-left)/(right-left)*width,(top-merc_y(lat))/(top-bottom)*height)
def ring(r):
    p = [project(*xy[:2]) for xy in r.coords]
    return 'M'+'L'.join(f'{x:.1f} {y:.1f}' for x,y in p)+'Z'
def path(g):
    if g.geom_type=='Polygon': return ring(g.exterior)+''.join(ring(r) for r in g.interiors)
    if hasattr(g,'geoms'): return ''.join(path(z) for z in g.geoms)
    return ''
svg=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="{width}" height="{height}" role="img"><title>Mapped broad habitats in Hammersmith &amp; Fulham, Natural England 2022–23</title>']
for confidence in ('medium','high'):
    for category, (label,color) in styles.items():
        if not groups[(category,confidence)]: continue
        geometry=union_all(groups[(category,confidence)]).simplify(0.000008,preserve_topology=True).intersection(boundary)
        if geometry.is_empty: continue
        svg.append(f'<path id="{category}-{confidence}" fill="{color}" fill-opacity="{0.43 if confidence=="medium" else 0.83}" fill-rule="evenodd" d="{path(geometry)}"/>')
svg.append(f'<path id="borough-boundary" fill="none" stroke="#344b40" stroke-width="1.5" stroke-dasharray="5 4" d="{path(boundary)}"/>')
svg.append('</svg>')
out=root/'dist/data/habitat-overlay.svg'
out.write_text('\n'.join(svg)+'\n')
metadata={
    'dataset':'Natural England Living England 2022–23 (Zone 10)',
    'source':'https://www.data.gov.uk/dataset/3a87c13c-1303-4452-9da4-5bb0ce84667f/living-england-2022-23',
    'technicalGuide':'https://publications.naturalengland.org.uk/publication/5260859937652736',
    'service':'https://services.arcgis.com/JJzESW51TqeY9uat/arcgis/rest/services/Living_England_2022_2023/FeatureServer/10',
    'license':'Open Government Licence v3.0',
    'copyright':'© Natural England 2024. Contains: OS data © Crown copyright and database rights 2023 OS AC0000851168; Natural England Licence No. 2011/052 British Geological Survey © NERC. All rights reserved; © Environment Agency 2023. All rights reserved; © Rural Payments Agency 2022; NERC EDS Environmental Information Data Centre; National Plant Monitoring Scheme and survey data (2015-2023) organised and funded by the UKCEH, BSBI, Plantlife and JNCC, indebted to all volunteers who contribute data to the scheme; Modified Copernicus Sentinel data 2023; © Forestry Commission 2022; Soils Data © Cranfield University (NSRI) and for the Controller of HMSO 2005; © Carlos Bedson & Manchester Metropolitan University 2019; British Geological Survey materials © UKRI 2016; HadUK-Grid data © Met Office 2018; Modified Copernicus Climate Change Service information 2023; © Bluesky International Ltd 2024; Map services and data available from U.S. Geological Survey, National Geospatial Program; © Department for Energy Security and Net Zero; © OpenStreetMap 2024.',
    'boundary':'https://www.planning.data.gov.uk/entity/8600296.geojson',
    'bounds':[[s,w],[n,e]],
    'classes':[{'id':k,'label':v[0],'colour':v[1],'medium':counts[k,'medium'],'high':counts[k,'high']} for k,v in styles.items() if counts[k,'medium']+counts[k,'high']],
    'description':'Selected broad habitat classes with medium, high or very high source reliability, clipped to the Hammersmith & Fulham borough. Low and very low confidence and other land-cover classes omitted. Areas are classifications, not field-confirmed habitat, public access or bird occurrences.'
}
(root/'dist/data/habitat-overlay.json').write_text(json.dumps(metadata,indent=2)+'\n')
print(json.dumps(metadata['classes'],indent=2))
print('SVG bytes',out.stat().st_size)
