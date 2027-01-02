class_name Strassen
# Das Straßennetz. NUR hier ändern, wenn Straßen anders verlaufen sollen.
const BREITE := 8.0
const PLAN := [
	{"name": "nord", "rund": true, "p": [[-98,-2],[-72,9],[-44,-3],[-16,5],[12,0],[34,0],[62,0],[74,0],[90,-6],[104,-26],[98,-54],[76,-66],[62,-66],[34,-66],[20,-66],[-8,-78],[-40,-60],[-68,-76],[-98,-58],[-108,-28]]},
	{"name": "sued", "rund": true, "p": [[-98,36],[-72,50],[-46,36],[-18,48],[10,32],[28,50],[20,76],[-6,88],[-34,72],[-64,90],[-94,74],[-108,54]]},
	{"name": "west", "rund": false, "p": [[-72,9],[-80,28],[-72,50]]},
	{"name": "mitte", "rund": false, "p": [[-16,5],[-24,26],[-18,48]]},
	{"name": "oben", "rund": false, "p": [[-44,-3],[-34,-32],[-40,-60]]},
]
static var _wege := {}

# Punkte im Abstand von etwa 1,5 m entlang einer weichen Kurve.
static func wege() -> Dictionary:
	if _wege.is_empty():
		for s in PLAN:
			var k: Array = s["p"].map(func(a): return Vector3(a[0], 0, a[1]))
			var n := k.size()
			var erg := PackedVector3Array()
			var stuecke: int = n if s["rund"] else n - 1
			for i in stuecke:
				var a: Vector3 = k[(i - 1 + n) % n] if s["rund"] or i > 0 else k[0]
				var b: Vector3 = k[i]
				var c: Vector3 = k[(i + 1) % n]
				var d: Vector3 = k[(i + 2) % n] if s["rund"] or i + 2 < n else k[n - 1]
				var teile := maxi(2, int(b.distance_to(c) / 1.5))
				for t in teile:
					erg.append(b.cubic_interpolate(c, a, d, float(t) / teile))
			if not s["rund"]:
				erg.append(k[n - 1])
			_wege[s["name"]] = {"p": erg, "rund": s["rund"]}
	return _wege

static func richtung(p: PackedVector3Array, i: int, rund: bool) -> Vector3:
	var n := p.size()
	var a := p[(i - 1 + n) % n] if rund or i > 0 else p[0]
	var b := p[(i + 1) % n] if rund or i < n - 1 else p[n - 1]
	return (b - a).normalized()

# Seitlich versetzte Linie (positiv = rechts in Laufrichtung).
static func versetzt(name: String, abstand: float) -> PackedVector3Array:
	var w: Dictionary = wege()[name]
	var p: PackedVector3Array = w["p"]
	var erg := PackedVector3Array()
	for i in p.size():
		var r := richtung(p, i, w["rund"])
		erg.append(p[i] + Vector3(-r.z, 0, r.x) * abstand)
	return erg

static func abstand(q: Vector3, ohne := "") -> float:
	var best := 1e9
	for name in wege():
		if name == ohne:
			continue
		for p in wege()[name]["p"]:
			best = minf(best, Vector2(p.x - q.x, p.z - q.z).length_squared())
	return sqrt(best)
