extends Node
# Planar Reflection: eine an der Straße gespiegelte Kamera.
const HOEHE := 0.035
var sv: SubViewport
var cam: Camera3D

func _ready() -> void:
	sv = SubViewport.new()
	sv.use_hdr_2d = true
	sv.size = Vector2i(800, 450)
	sv.render_target_update_mode = SubViewport.UPDATE_DISABLED
	add_child(sv)
	cam = Camera3D.new()
	cam.cull_mask = 0xFFFFF & ~2   # Boden (Ebene 2) nicht mitspiegeln
	var e := Environment.new()
	e.background_mode = Environment.BG_SKY
	cam.environment = e
	sv.add_child(cam)
	cam.current = true
	RenderingServer.global_shader_parameter_set("spiegel_bild", sv.get_texture())

func aktualisieren(haupt: Camera3D, umgebung: Environment, nass: float) -> void:
	sv.render_target_update_mode = SubViewport.UPDATE_ALWAYS if nass > 0.02 else SubViewport.UPDATE_DISABLED
	if nass <= 0.02 or haupt == null:
		return
	var fenster := get_viewport().get_visible_rect().size
	var gr := Vector2i(int(450.0 * fenster.x / fenster.y), 450)
	if sv.size != gr:
		sv.size = gr
	cam.environment.sky = umgebung.sky
	cam.environment.ambient_light_source = umgebung.ambient_light_source
	cam.environment.ambient_light_color = umgebung.ambient_light_color
	cam.environment.ambient_light_energy = umgebung.ambient_light_energy
	var t := haupt.global_transform
	var spiegeln := Vector3(1, -1, 1)
	var pos := t.origin
	pos.y = 2.0 * HOEHE - pos.y
	cam.global_transform = Transform3D(Basis(t.basis.x * spiegeln, -(t.basis.y * spiegeln), t.basis.z * spiegeln), pos)
	cam.fov = haupt.fov
	cam.far = 250
