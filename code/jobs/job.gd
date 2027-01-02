class_name Job
extends Node3D
# Gemeinsame Regeln aller Jobs. Jeder Job hat eine eigene Datei.
signal fertig(lohn: float, erledigt: int, gesamt: int)
var daten: Dictionary
var ziele := []      # {"pos": Vector3, "marke": Node3D, "fertig": bool}
var erledigt := 0
var zeit := 0.0
var aktiv := true

func starten(_stadt: Node) -> void:
	pass

func ziel_dazu(pos: Vector3, c := Color(1.0, 0.85, 0.2)) -> Dictionary:
	var marke := Node3D.new()
	marke.position = pos
	add_child(marke)
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = Color(c, 0.22)
	Bau.zylinder(marke, Vector3(0, 6, 0), 0.12, 9, m)
	var z := {"pos": pos, "marke": marke, "fertig": false}
	ziele.append(z)
	return z

func abhaken(z: Dictionary) -> void:
	if z["fertig"] or not aktiv:
		return
	z["fertig"] = true
	z["marke"].visible = false
	erledigt += 1
	if erledigt == ziele.size():
		beenden()

func beenden() -> void:
	if not aktiv:
		return
	aktiv = false
	var lohn: float = erledigt * daten["lohn"]
	if erledigt == ziele.size():
		lohn += daten["bonus"]
	fertig.emit(lohn, erledigt, ziele.size())

func hinweis(_spieler: Vector3) -> String:
	return ""

func benutzen(_spieler: Vector3) -> void:
	pass

func klick(_von: Vector3, _richtung: Vector3) -> void:
	pass

func aktualisieren(delta: float) -> void:
	zeit -= delta
	if zeit <= 0:
		beenden()

func nahes_ziel(p: Vector3, r: float) -> Dictionary:
	for z in ziele:
		if not z["fertig"] and Vector2(p.x - z["pos"].x, p.z - z["pos"].z).length() < r:
			return z
	return {}

static func naechste_haeuser(stadt: Node, anzahl: int) -> Array:
	var l: Array = stadt.haeuser.filter(func(h): return not h["zuhause"] and h["kasten_da"])
	l.sort_custom(func(a, b): return a["pos"].distance_squared_to(stadt.zuhause["pos"]) < b["pos"].distance_squared_to(stadt.zuhause["pos"]))
	l = l.slice(0, anzahl * 2)
	l.shuffle()
	return l.slice(0, anzahl)
