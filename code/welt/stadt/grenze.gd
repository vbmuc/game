extends "res://welt/stadt/fluss.gd"
# Grundstücksgrenzen und Zäune: immer am Rand, nie auf Gehweg oder Straße.
const ZAUN_ABSTAND := 6.9    # Abstand zur Straßenmitte (Gehweg endet bei 6,6)
var umrisse := []       # belegte Flächen (Vielecke), damit nichts ineinander steht
var grundstuecke := []       # {"t", "m", "garten", "weg_x", "art"}

# Wie weit reicht der Vorgarten an der Stelle x? Folgt der Kurve der Straße.
func _vorne_bei(t: Transform3D, x: float, m: Vector2, garten: float) -> float:
	var z := m.y / 2 + 0.8
	var ende := m.y / 2 + garten + 1.5
	var vorher := strassenweite(t * Vector3(x, 0, z))
	while z < ende:
		var d := strassenweite(t * Vector3(x, 0, z + 0.2))
		if d < ZAUN_ABSTAND:
			return minf(ende, z + 0.2 * clampf((vorher - ZAUN_ABSTAND) / maxf(0.001, vorher - d), 0.0, 1.0))
		vorher = d
		z += 0.2
	return ende

# Liegt der ganze Umriss (Haus samt Terrasse) weit genug von jeder Straße weg?
func _rechteck_frei(t: Transform3D, r: Rect2) -> bool:
	var ecken := [r.position, Vector2(r.end.x, r.position.y), r.end, Vector2(r.position.x, r.end.y)]
	for i in 4:
		var a: Vector2 = ecken[i]
		var b: Vector2 = ecken[(i + 1) % 4]
		var n := int(a.distance_to(b)) + 1
		for k in n:
			var p := a.lerp(b, float(k) / n)
			if strassenweite(t * Vector3(p.x, 0, p.y)) < ZAUN_ABSTAND - 0.1:
				return false
	return true

func _ecken(t: Transform3D, r: Rect2) -> PackedVector2Array:
	var erg := PackedVector2Array()
	for e in [r.position, Vector2(r.end.x, r.position.y), r.end, Vector2(r.position.x, r.end.y)]:
		var p := t * Vector3(e.x, 0, e.y)
		erg.append(Vector2(p.x, p.z))
	return erg

func _ueberschneidet(t: Transform3D, r: Rect2) -> bool:
	var neu := _ecken(t, r)
	return umrisse.any(func(u): return not Geometry2D.intersect_polygons(neu, u).is_empty())

func _merken(t: Transform3D, r: Rect2) -> void:
	umrisse.append(_ecken(t, r))

# Platz, den ein Haus wirklich braucht (mit Stufen, Tonnen, Terrasse, Vorgarten).
func _hausflaeche(m: Vector2, garten: float, hinten := 2.5) -> Rect2:
	return Rect2(-m.x / 2 - 0.9, -m.y / 2 - hinten - 0.1, m.x + 1.8, m.y + hinten + 0.1 + maxf(1.9, garten - 0.3))

func _punkt_erlaubt(p: Vector3, eigenes: int) -> bool:
	if strassenweite(p) < ZAUN_ABSTAND - 0.15:
		return false
	if p.x > FLUSS_A - 0.8 and p.x < FLUSS_B + 0.8:
		return false
	if p.x > 56 and p.x < 94 and p.z > 8 and p.z < 58:
		return false
	for h in haeuser:
		var l: Vector3 = h["basis"].inverse() * (p - h["pos"])
		var m: Vector2 = h["m"]
		if absf(l.x) < m.x / 2 + 0.3 and absf(l.z) < m.y / 2 + 0.3:
			return false
	# nicht quer durch andere Grundstücke, Parkplätze usw.
	var q := Vector2(p.x, p.z)
	for i in umrisse.size():
		if i != eigenes and absf(umrisse[i][0].x - q.x) < 32 and absf(umrisse[i][0].y - q.y) < 32 and Geometry2D.is_point_in_polygon(q, umrisse[i]):
			return false
	return true

func _zaeune_bauen() -> void:
	for nr in grundstuecke.size():
		var g: Dictionary = grundstuecke[nr]
		var t: Transform3D = g["t"]
		var m: Vector2 = g["m"]
		var x0 := -m.x / 2 - 0.8
		var x1 := m.x / 2 + 0.8
		var hinten: float = -m.y / 2 - g["hinten"]
		var luecken := [[g["weg_x"], 1.0]]
		if g["einfahrt"]:
			luecken.append([4.2, 1.35])
		var umriss := []          # lokale Punkte rundherum, null = Lücke
		# Vorderseite: genau von Pfosten zu Pfosten
		var kanten := [x0]
		luecken.sort_custom(func(a, b): return a[0] < b[0])
		for l in luecken:
			kanten.append_array([l[0] - l[1], l[0] + l[1]])
		kanten.append(x1)
		for k in range(0, kanten.size(), 2):
			var a: float = kanten[k]
			var b: float = kanten[k + 1]
			if b - a > 0.35:
				var n := maxi(1, int((b - a) / 0.4))
				for i in n + 1:
					var x := lerpf(a, b, float(i) / n)
					umriss.append(Vector2(x, _vorne_bei(t, x, m, g["garten"])))
			if k + 2 < kanten.size():
				umriss.append(null)
		for l in luecken:
			var li := t * Vector3(l[0] - l[1], 0, _vorne_bei(t, l[0] - l[1], m, g["garten"]))
			var re := t * Vector3(l[0] + l[1], 0, _vorne_bei(t, l[0] + l[1], m, g["garten"]))
			if _punkt_erlaubt(li, g["u"]) and _punkt_erlaubt(re, g["u"]):
				bau.tor(li, re, g["art"], l[1] < 1.2)
		var ecken := [Vector2(x1, _vorne_bei(t, x1, m, g["garten"])), Vector2(x1, hinten), Vector2(x0, hinten), Vector2(x0, _vorne_bei(t, x0, m, g["garten"]))]
		for e in 3:
			var a: Vector2 = ecken[e]
			var b: Vector2 = ecken[e + 1]
			var k := int(a.distance_to(b) / 0.4) + 1
			for i in range(1, k + 1):
				umriss.append(a.lerp(b, float(i) / k))
		umriss.append(null)
		var linie := []
		for q in umriss:
			var p := Vector3.ZERO if q == null else t * Vector3(q.x, 0, q.y)
			if q == null or not _punkt_erlaubt(p, g["u"]):
				# keine winzigen Zaunreste
				if linie.size() >= 4 or (q == null and linie.size() >= 2):
					bau.zaun_linie(linie, g["art"])
				linie = []
			else:
				linie.append(p)
