class_name Haeuser
extends "res://welt/haeuser/typ_stadthaus.gd"
# Wählt den Haustyp aus. Die Typen stehen in welt/haeuser/.

# Baut ein Haus. Liefert Türposition (lokal).
func bauen(typ: String, t: Transform3D, zuhause := false) -> Vector3:
	var n := Node3D.new()
	n.transform = t
	welt.add_child(n)
	var m := masse(typ)
	var w := m.x
	var d := m.y
	var z := d / 2
	var tuer_x := 0.0
	match typ:
		"modern":
			tuer_x = _typ_modern(n, t, typ, zuhause, w, d)
		"mehr":
			tuer_x = _typ_mehr(n, t, typ, zuhause, w, d)
		"hochhaus":
			tuer_x = _typ_hochhaus(n, t, typ, zuhause, w, d)
		"laden":
			tuer_x = _typ_laden(n, t, typ, zuhause, w, d)
		"bungalow":
			tuer_x = _typ_bungalow(n, t, typ, zuhause, w, d)
		_:
			tuer_x = _typ_stadthaus(n, t, typ, zuhause, w, d)
	return Vector3(tuer_x, 0, z + 1.6)
