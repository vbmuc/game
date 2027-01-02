class_name Spur
extends RefCounted
# Eine Fahrspur: Punkte mit Weglänge. So halten Autos sauber Abstand.
var p: PackedVector3Array
var l := PackedFloat32Array()
var laenge := 0.0
var name := ""
var seite := 1.0
var rund := true
var autos := []
var verboten := []    # [von, bis] in Metern: hier nicht am Rand parken

static func aus_strasse(strasse: String, s: float) -> Spur:
	var e := Spur.new()
	e.name = strasse
	e.seite = s
	e.rund = Strassen.wege()[strasse]["rund"]
	e.p = Strassen.versetzt(strasse, 2.0 * s)
	if s < 0:
		e.p.reverse()
	for i in e.p.size():
		e.l.append(e.laenge)
		if i < e.p.size() - 1 or e.rund:
			e.laenge += e.p[i].distance_to(e.p[(i + 1) % e.p.size()])
	return e

func ort(s: float) -> Array:   # [Position, Richtung]
	s = fposmod(s, laenge) if rund else clampf(s, 0.0, laenge - 0.01)
	var i := clampi(l.bsearch(s, false) - 1, 0, p.size() - 1)
	var b := (i + 1) % p.size()
	if not rund and b == 0:
		b = i
		i -= 1
	var v := p[b] - p[i]
	var d := v.length()
	# Richtung über zwei Punkte mitteln, damit Autos nicht ruckeln
	var c := p[(b + 1) % p.size()] if rund or b + 1 < p.size() else p[b]
	var r := v.normalized().lerp((c - p[b]).normalized() if c != p[b] else v.normalized(), clampf((s - l[i]) / maxf(d, 0.01), 0, 1)).normalized()
	return [p[i] + v.normalized() * (s - l[i]), r]

func naechste(q: Vector3) -> float:
	var best := 0
	for i in p.size():
		if p[i].distance_squared_to(q) < p[best].distance_squared_to(q):
			best = i
	return l[best]

func abstand(von: float, zu: float) -> float:
	return fposmod(zu - von, laenge)

func rand_frei(s: float, halb: float) -> bool:
	s = fposmod(s, laenge)
	for v in verboten:
		if abstand(v[0], s) < abstand(v[0], v[1]):
			return false
	for a in autos:
		if a["zustand"] == "rand" or a.get("ziel_rand", -1.0) >= 0:
			var q: float = a["s"] if a["zustand"] == "rand" else a["ziel_rand"]
			if minf(abstand(s, q), abstand(q, s)) < halb + a["halb"] + 1.6:
				return false
	return true
