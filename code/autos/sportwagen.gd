extends "res://autos/typen.gd"
# Sportwagen: "Car Concept" von Khronos (CC BY 4.0), Kennzeichen und Emblem ausgeblendet.
static var lacke := {}

static func _scheibe() -> StandardMaterial3D:
	var g := Mat.farbe(Color(0.03, 0.05, 0.07, 0.72), 0.03, 0.6)
	g.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	return g

static func _anpassen(k: Node, farbe: Color) -> void:
	var name := String(k.name)
	if name.contains("License") or name.contains("Emblem"):
		k.visible = false
	if k is MeshInstance3D:
		# Innenraum und Technik nur aus der Nähe zeichnen
		if name.begins_with("Interior") or name.begins_with("Engine") or name.contains("Brake") or name.begins_with("Axles"):
			k.visibility_range_end = 18.0
			k.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		for i in k.mesh.get_surface_count():
			var mat = k.mesh.surface_get_material(i)
			if mat and mat.resource_name == "Glass":
				k.set_surface_override_material(i, _scheibe())
			elif mat and mat.resource_name.begins_with("Paint"):
				var key := [farbe, mat.resource_name]
				if not lacke.has(key):
					var l := StandardMaterial3D.new()
					l.albedo_color = farbe if mat.resource_name.begins_with("Paint 1") else farbe.darkened(0.6)
					l.metallic = 0.65
					l.roughness = 0.22
					l.clearcoat_enabled = true
					l.clearcoat_roughness = 0.05
					lacke[key] = l
				k.set_surface_override_material(i, lacke[key])
	for c in k.get_children():
		_anpassen(c, farbe)
