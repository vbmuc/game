extends "res://welt/stadt/fest.gd"
# Bordstein und Gehweg. Form kommt aus dem Abstand zur nächsten Straße: darum ragt nie etwas auf die Fahrbahn.
const R := 0.5              # Rasterweite
const NX := 501
const NZ := 461
const BORD_AB := 4.0        # Fahrbahnrand
const BORD_BIS := 4.27
const WEG_BIS := 6.6        # Außenkante Gehweg = Grundstücksgrenze
const BORD_H := 0.16
const WEG_H := 0.11
var feld := PackedFloat32Array()
var einfahrten := []       # [Transform, Rect2]: hier ist der Bordstein abgesenkt

func _feld_rechnen() -> void:
	feld.resize(NX * NZ)
	feld.fill(99.0)
	for name in Strassen.wege():
		var w: Dictionary = Strassen.wege()[name]
		var p: PackedVector3Array = w["p"]
		for i in (p.size() if w["rund"] else p.size() - 1):
			var a := Vector2(p[i].x + 125, p[i].z + 115)
			var b := Vector2(p[(i + 1) % p.size()].x + 125, p[(i + 1) % p.size()].z + 115)
			var ab := b - a
			var l2 := maxf(ab.length_squared(), 0.0001)
			for z in range(maxi(0, int((minf(a.y, b.y) - 9) / R)), mini(NZ, int((maxf(a.y, b.y) + 9) / R) + 1)):
				for x in range(maxi(0, int((minf(a.x, b.x) - 9) / R)), mini(NX, int((maxf(a.x, b.x) + 9) / R) + 1)):
					var q := Vector2(x * R, z * R)
					var d := q.distance_to(a + ab * clampf((q - a).dot(ab) / l2, 0.0, 1.0))
					if d < feld[z * NX + x]:
						feld[z * NX + x] = d

# Schneller Abstand zur nächsten Straße.
func strassenweite(p: Vector3) -> float:
	var x := clampf((p.x + 125) / R, 0, NX - 1.001)
	var z := clampf((p.z + 115) / R, 0, NZ - 1.001)
	var i := int(z) * NX + int(x)
	var fx := x - int(x)
	return lerpf(lerpf(feld[i], feld[i + 1], fx), lerpf(feld[i + NX], feld[i + NX + 1], fx), z - int(z))

# Schneidet ein Vieleck (x, z, abstand) an einer Abstandsgrenze ab.
func _schnitt(v: Array, grenze: float, groesser: bool) -> Array:
	var erg := []
	for i in v.size():
		var a: Vector3 = v[i]
		var b: Vector3 = v[(i + 1) % v.size()]
		var ain := a.z >= grenze if groesser else a.z <= grenze
		var bin := b.z >= grenze if groesser else b.z <= grenze
		if ain:
			erg.append(a)
		if ain != bin:
			var m := a.lerp(b, (grenze - a.z) / (b.z - a.z))
			m.z = grenze
			erg.append(m)
	return erg

func _dreieck(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, n: Vector3) -> void:
	if (c - a).cross(b - a).dot(n) < 0:
		var t := b
		b = c
		c = t
	for p in [a, b, c]:
		st.set_normal(n)
		st.add_vertex(p)

# Senkrechte Kante entlang einer Abstandslinie.
func _kanten(st: SurfaceTool, v: Array, grenze: float, unten: float, oben: float, grad: Vector2, aussen: float) -> void:
	for i in v.size():
		var a: Vector3 = v[i]
		var b: Vector3 = v[(i + 1) % v.size()]
		if absf(a.z - grenze) > 0.0001 or absf(b.z - grenze) > 0.0001 or a.distance_to(b) < 0.001:
			continue
		var n := Vector3(b.y - a.y, 0, a.x - b.x).normalized()
		if (n.x * grad.x + n.z * grad.y) * aussen < 0:
			n = -n
		var a0 := Vector3(a.x, unten, a.y)
		var b0 := Vector3(b.x, unten, b.y)
		var h := Vector3(0, oben - unten, 0)
		_dreieck(st, a0, b0, b0 + h, n)
		_dreieck(st, a0, b0 + h, a0 + h, n)

func _gehwege() -> void:
	var tore := einfahrten.map(func(e): return [e[0].affine_inverse(), e[1], e[0] * Vector3(e[1].get_center().x, 0, e[1].get_center().y)])
	var weg := SurfaceTool.new()
	var bord := SurfaceTool.new()
	weg.begin(Mesh.PRIMITIVE_TRIANGLES)
	bord.begin(Mesh.PRIMITIVE_TRIANGLES)
	for z in NZ - 1:
		for x in NX - 1:
			var i := z * NX + x
			var d00 := feld[i]
			var d10 := feld[i + 1]
			var d01 := feld[i + NX]
			var d11 := feld[i + NX + 1]
			if minf(minf(d00, d10), minf(d01, d11)) > WEG_BIS or maxf(maxf(d00, d10), maxf(d01, d11)) < BORD_AB:
				continue
			var x0 := x * R - 125
			var z0 := z * R - 115
			var mitte := Vector3(x0 + R / 2, 0, z0 + R / 2)
			var offen := false
			for e in tore:
				if absf(e[2].x - mitte.x) < 7 and absf(e[2].z - mitte.z) < 7:
					var q: Vector3 = e[0] * mitte
					if e[1].has_point(Vector2(q.x, q.z)):
						offen = true
			if offen:
				continue
			var zelle := [Vector3(x0, z0, d00), Vector3(x0 + R, z0, d10), Vector3(x0 + R, z0 + R, d11), Vector3(x0, z0 + R, d01)]
			var grad := Vector2(d10 - d00 + d11 - d01, d01 - d00 + d11 - d10)
			for teil in [[bord, BORD_AB, BORD_BIS, BORD_H], [weg, BORD_BIS, WEG_BIS, WEG_H]]:
				var v := _schnitt(_schnitt(zelle, teil[1], true), teil[2], false)
				for k in range(1, v.size() - 1):
					_dreieck(teil[0], Vector3(v[0].x, teil[3], v[0].y), Vector3(v[k].x, teil[3], v[k].y), Vector3(v[k + 1].x, teil[3], v[k + 1].y), Vector3.UP)
				if teil[0] == bord:
					_kanten(bord, v, BORD_AB, 0.0, BORD_H, grad, -1.0)
					_kanten(bord, v, BORD_BIS, WEG_H, BORD_H, grad, 1.0)
				else:
					_kanten(weg, v, WEG_BIS, 0.0, WEG_H, grad, 1.0)
	for e in [[weg, Mat.flaeche("gehweg")], [bord, Mat.flaeche("gehweg", Color(0.52, 0.52, 0.54))]]:
		var mi := MeshInstance3D.new()
		mi.mesh = e[0].commit()
		mi.material_override = e[1]
		mi.layers = 2
		add_child(mi)
