extends "res://leute/teile/hund.gd"
# Spazieren, Joggen, Gassi gehen, ausweichen, stehen bleiben und reden
const VORNAMEN_F := ["Sabine", "Ayşe", "Claudia", "Lena", "Petra", "Mia", "Jasmin", "Frau Kowalski", "Hannah", "Birgit"]
const VORNAMEN_M := ["Murat", "Jürgen", "Tobias", "Kevin", "Herr Lehmann", "Paul", "Dennis", "Giovanni", "Uwe", "Max"]
var ruhe := 4.0      # Pause zwischen zwei Remplern

func _neu(bewegung: String, name := "") -> Node3D:
	var typ: String = name if name != "" else NAMEN[zaehler % NAMEN.size()]
	var f := figur(typ, bewegung)
	zaehler += 1
	f.scale = Vector3.ONE * rng.randf_range(0.94, 1.05)
	add_child(f)
	return f

func _person(f: Node3D, art: String) -> Dictionary:
	var w: bool = String(f.get_meta("typ")).begins_with("female")
	var namen := VORNAMEN_F if w else VORNAMEN_M
	return {"n": f, "art": art, "weiblich": w, "name": namen[zaehler % namen.size()], "stimme": rng.randf_range(0.85, 1.2), "zustand": "geht", "blick": null, "zurueck": 0.0}

func _laeufer(bewegung: String, weg: PackedVector3Array, rund: bool, v: float, hund := false) -> void:
	var f := _neu(bewegung)
	var i := rng.randi() % weg.size()
	f.position = weg[i] + Vector3(0, 0.11, 0)
	var l := _person(f, "hund" if hund else ("jogger" if bewegung == "run" else "geht"))
	l.merge({"weg": weg, "rund": rund, "i": i, "d": 1 if rng.randf() < 0.5 else -1, "v": v, "gang": bewegung, "tempo": v / (3.0 if bewegung == "run" else 1.3)})
	f.get_meta("ap").speed_scale = l["tempo"]
	if hund:
		l["hund"] = _hund([Color(0.45, 0.28, 0.13), Color(0.08, 0.07, 0.06), Color(0.82, 0.7, 0.5), Color(0.9, 0.88, 0.85)][rng.randi() % 4])
		var leine := MeshInstance3D.new()
		var c := CylinderMesh.new()
		c.top_radius = 0.008
		c.bottom_radius = 0.008
		c.height = 1.0
		leine.mesh = c
		leine.material_override = Mat.farbe(Color(0.5, 0.05, 0.05), 0.6)
		add_child(leine)
		l["leine"] = leine
	leute.append(l)

# Jemand, der an einer Stelle steht oder sitzt.
func _steher(f: Node3D, bewegung: String) -> void:
	var l := _person(f, "sitzt" if bewegung in ["sit", "tisch"] else "steht")
	l["gang"] = bewegung
	l["tempo"] = 1.0
	l["heim_blick"] = f.rotation.y
	leute.append(l)

# --- Reden -------------------------------------------------------
func naechster(p: Vector3, weite := 2.6) -> Dictionary:
	var best := {}
	var d := weite
	for l in leute:
		var e: float = l["n"].global_position.distance_to(p)
		if e < d:
			d = e
			best = l
	return best

func ansprechen(l: Dictionary, rempler: bool) -> void:
	l["zustand"] = "redet"
	var liste: Array = Gespraeche.REMPLER if rempler else Gespraeche.ANSPRECHEN
	if rempler and l["art"] == "hund":
		liste = Gespraeche.HUND
	elif rempler and l["art"] == "jogger":
		liste = Gespraeche.JOGGER
	get_parent().dialog.starten(l, liste[rng.randi() % liste.size()])

func bewegen(l: Dictionary, art: String) -> void:
	if l["art"] == "sitzt":
		return
	spielen(l["n"], art, 0.3, 1.0)
	l["zurueck"] = 3.2

func weitergehen(l: Dictionary) -> void:
	l["zustand"] = "geht"
	l["frei"] = 5.0
	ruhe = 7.0
	if l["art"] != "sitzt":
		spielen(l["n"], l["gang"], 0.4, l["tempo"])

func aktualisieren(delta: float, spieler: Vector3) -> void:
	ruhe -= delta
	var spiel := get_parent()
	for l in leute:
		var n: Node3D = l["n"]
		var weit := n.global_position.distance_to(spieler)
		n.get_meta("ap").active = weit < 65.0
		if l["zustand"] == "redet":
			_zuwenden(l, spieler, delta)
			l["zurueck"] -= delta
			if l["zurueck"] < 0 and l["art"] != "sitzt":
				l["zurueck"] = 1e9
				spielen(n, "zuhoeren", 0.5, 1.0)
			if l.has("hund"):
				_hund_folgt(l, delta, false)
			continue
		if not l.has("weg"):
			if l["art"] == "steht":
				n.rotation.y = lerp_angle(n.rotation.y, l["heim_blick"], minf(1.0, delta * 3.0))
			continue
		_gehen(l, delta, spieler, spiel)

func _zuwenden(l: Dictionary, spieler: Vector3, delta: float) -> void:
	if l["art"] == "sitzt":
		return
	var n: Node3D = l["n"]
	var d := spieler - n.global_position
	n.rotation.y = lerp_angle(n.rotation.y, atan2(-d.x, -d.z), minf(1.0, delta * 7.0))

func _gehen(l: Dictionary, delta: float, spieler: Vector3, spiel: Node) -> void:
	var n: Node3D = l["n"]
	var weg: PackedVector3Array = l["weg"]
	l["frei"] = l.get("frei", 0.0) - delta
	var zum := spieler - n.position
	zum.y = 0
	var hoch: bool = absf(spieler.y - n.position.y) > 1.6
	if zum.length() < 1.25 and not hoch and l["frei"] <= 0 and ruhe <= 0 and not spiel.dialog.offen() and spiel.spieler.frei:
		ansprechen(l, true)
		return
	var ziel: Vector3 = weg[l["i"]] + Vector3(0, 0.11, 0)
	var d := ziel - n.position
	if d.length() < 0.6:
		var naechstes: int = l["i"] + l["d"]
		if l["rund"]:
			naechstes = (naechstes + weg.size()) % weg.size()
		elif naechstes < 0 or naechstes >= weg.size():
			l["d"] = -l["d"]
			naechstes = l["i"] + l["d"]
		l["i"] = naechstes
		ziel = weg[l["i"]] + Vector3(0, 0.11, 0)
		d = ziel - n.position
	var r := d.normalized()
	# um den Spieler und andere Leute herumgehen statt stehen zu bleiben
	if zum.length() < 2.2 and not hoch and zum.normalized().dot(r) > 0.1:
		var quer := Vector3(-r.z, 0, r.x)
		r = (r + quer * (-1.0 if zum.dot(quer) > 0 else 1.0) * (2.4 - zum.length()) * 1.3).normalized()
	n.position += r * l["v"] * delta
	n.position.y = lerpf(n.position.y, ziel.y, 0.2)
	n.rotation.y = lerp_angle(n.rotation.y, atan2(-r.x, -r.z), minf(1.0, delta * 6.0))
	if l.has("hund"):
		_hund_folgt(l, delta, true)

func _hund_folgt(l: Dictionary, delta: float, laeuft: bool) -> void:
	var n: Node3D = l["n"]
	var h: Node3D = l["hund"]
	var vorn: Vector3 = n.position - n.basis.z * 1.0 + n.basis.x * 0.55
	if laeuft:
		h.position = h.position.lerp(vorn, minf(1.0, delta * 5.0)) if h.position.distance_to(vorn) < 4.0 else vorn
		h.rotation.y = lerp_angle(h.rotation.y, n.rotation.y, minf(1.0, delta * 6.0))
	var s := sin(Time.get_ticks_msec() * 0.012) * (0.45 if laeuft else 0.0)
	var beine: Array = h.get_meta("beine")
	for k in 4:
		beine[k].rotation.x = s if k == 0 or k == 3 else -s
	var hand: Vector3 = n.position + n.basis.x * 0.3 + Vector3(0, 0.85, 0)
	var hals: Vector3 = h.position + Vector3(0, 0.55, 0) - h.basis.z * 0.3
	var leine: MeshInstance3D = l["leine"]
	var v := hals - hand
	leine.position = (hand + hals) / 2
	leine.basis = Basis(Quaternion(Vector3.UP, v.normalized())) * Basis.from_scale(Vector3(1, v.length(), 1))
