====================================================================
AVANTASIA — GUÍA DE ARCHIVOS MULTIMEDIA (.PNG / .JPG / .MP3)
====================================================================

Puedes reemplazar o añadir cualquier imagen (.png / .jpg) o audio (.mp3)
directamente en estas carpetas. El juego detecta los archivos
automáticamente al recargar la página (si falta un archivo, usa el
gráfico o sonido procedural integrado sin errores).

--------------------------------------------------------------------
1. IMÁGENES (public/assets/images/)
   * Usa .png cuando necesites fondo transparente (iconos, cursores, sprites).
   * Usa .jpg o .png para fondos, retratos y pantallas completas.
--------------------------------------------------------------------

[backgrounds/]
  - menu_principal.jpg (o .png)       -> Fondo del menú principal
  - campana_fondo.jpg (o .png)        -> Fondo opcional de la pantalla de Campaña

[campaign/]
  - acto_1.jpg ... acto_8.jpg (.png)  -> Imagen mostrada al expandir cada libro (ACTO I - ACTO VIII)

[icons/actions/]
  - mover.png                         -> Botón Mo(v)er
  - detener.png                       -> Botón (D)etener
  - mantener.png                      -> Botón (M)antener posición
  - atacar.png                        -> Botón (A)tacar
  - patrullar.png                     -> Botón (P)atrullar
  - reparar.png                       -> Botón (R)eparar
  - recoger.png                       -> Botón R(e)coger
  - construir.png                     -> Botón Construir (B)
  - equipo.png                        -> Botón Equipo (C)
  - cancelar.png                      -> Botón Cancelar (ESC)
  - volver.png                        -> Botón Volver (ESC)
  - trabajadores_ociosos.png          -> Botón lateral F8

[icons/resources/]
  - oro.png                           -> Icono de Oro en barra superior
  - madera.png                        -> Icono de Madera en barra superior
  - comida.png                        -> Icono de Comida / Manutención
  - dia.png                           -> Orbe de Día
  - noche.png                         -> Orbe de Noche

[icons/items/]
  - item-helm-iron.png                -> Yelmo de Hierro Rúnico
  - item-neck-bone.png                -> Colgante de Médula Arcana
  - item-cloak-umbra.png              -> Capa de la Vigilia Sombría
  - item-chest-valdris.png            -> Coraza del Bastión Real
  - item-wrists-titan.png             -> Brazaletes de Puño Férreo
  - item-hands-plague.png             -> Guanteletes de Guerra
  - item-belt-lion.png                -> Cinturón del Campeón Caído
  - item-legs-grave.png               -> Quijotes de Acero Eterno
  - item-feet-march.png               -> Grebas de Marcha Implacable
  - item-ring-ember.png               -> Sortija de Esencia Bruta
  - item-ring-crown.png               -> Sello de la Guardia Real
  - item-trinket-heart.png            -> Corazón de Obsidiana
  - item-trinket-dawn.png             -> Emblema del Alba Inmortal

[icons/medals/]
  - awakening.png / chains.png / bastion.png / skirmish.png

[portraits/undead/]
  - obrero_esqueletico.png (.jpg)
  - guerrero_esqueletico.png (.jpg)
  - mago_peste.png (.jpg)
  - rey_caido.png (.jpg)

[portraits/human/]
  - obrero_humano.png (.jpg)
  - soldado_raso.png (.jpg)
  - fusilero.png (.jpg)
  - paladin.png (.jpg)

[portraits/buildings/]
  - necropolis_menor.png / zigurat_necrotico.png / sagrario_almas.png / cripta_hueso.png
  - ayuntamiento.png / granja.png / altar_luz.png / cuartel.png

[portraits/neutral/]
  - rata_ceniza.png (.jpg)
  - mina_oro.png (.jpg)

[textures/terrain/]
  - terreno_valdris.jpg (.png)        -> Textura repetible del suelo de Bahía de Valdris
  - arbol.png                         -> Sprite de árbol en el mapa
  - tocon.png                         -> Sprite opcional de tocón talado

[textures/units/]
  - <id_unidad>.png                   -> Ej: obrero_esqueletico.png, soldado_raso.png, rata_ceniza.png

[textures/buildings/]
  - <id_edificio>.png                 -> Ej: necropolis_menor.png, ayuntamiento.png
  - mina_oro.png                      -> Sprite de la mina de oro en el mapa

[cursors/]
  - cursor_normal.png                 -> Cursor principal
  - cursor_hover.png                  -> Cursor sobre botones
  - cursor_disabled.png               -> Cursor deshabilitado
  - cursor_objetivo_amarillo.png      -> Retícula amarilla
  - cursor_objetivo_verde.png         -> Retícula verde (aliado)
  - cursor_objetivo_rojo.png          -> Retícula roja (enemigo)
  - cursor_objetivo_celeste.png       -> Retícula celeste (atacar terreno)
  - cursor_borde_flecha.png           -> Flecha direccional de desplazamiento por borde (apuntando a la derecha)

[hud/]
  - pergamino_logros.jpg (.png)       -> Textura de fondo del pergamino de logros

--------------------------------------------------------------------
2. AUDIO (public/assets/audio/) — Formato .mp3
--------------------------------------------------------------------

[music/]
  - tema_menu.mp3                     -> Música del menú principal
  - batalla_muertos_vivientes.mp3     -> Música en partida (Muertos Vivientes)
  - batalla_humanos.mp3               -> Música en partida (Humanos)
  - victoria.mp3                      -> Fanfarria de victoria
  - derrota.mp3                       -> Tema de derrota

[ambient/]
  - niebla_necrotica.mp3              -> Ambiente en bucle del menú/ciudadela

[sfx/ui/]
  - hover.mp3                         -> Pasar cursor sobre botones
  - click.mp3                         -> Clic estándar
  - cadena_salida.mp3                 -> Transición de cadenas al salir
  - cadena_entrada.mp3                -> Transición de cadenas al entrar
  - libro_campana.mp3                 -> Abrir libro en campaña (ACTO I - VIII)
  - confirmar_guardado.mp3            -> Confirmar opciones / creación

[sfx/units/]
  - seleccion_unidad.mp3              -> Al seleccionar unidad
  - mover_orden.mp3                   -> Orden de mover / patrullar
  - atacar_orden.mp3                  -> Orden de atacar
  - ataque_espada.mp3                 -> Golpe cuerpo a cuerpo
  - descarga_magica.mp3               -> Disparo a distancia
  - talar_madera.mp3                  -> Obrero talando madera
  - reparar.mp3                       -> Obrero reparando o construyendo

[sfx/buildings/]
  - construccion_completa.mp3         -> Estructura terminada
  - entrenamiento_listo.mp3           -> Unidad entrenada lista

--------------------------------------------------------------------
3. MODELOS 3D DE BLENDER (.GLB / .GLTF) (public/assets/models/)
   * Exporta desde Blender en formato glTF Binary (.glb) con escala
     aplicada (Ctrl+A) y pivote centrado en la base (Y = 0).
   * Si el archivo no existe, el motor usa los modelos 3D procedurales
     y también puedes exportarlos a .glb desde el visor 3D del mapa.
--------------------------------------------------------------------

[models/environment/]
  - cripta_mapa.glb                   -> Geometría completa opcional de la cripta
  - ataud_rey_caido.glb               -> Sarcófago / ataúd real del fondo
  - pilar_cripta.glb                  -> Pilar gótico de la cripta

[models/characters/]
  - rey_caido.glb                     -> Modelo del Rey Caído (con animaciones)
  - saqueador.glb                     -> Modelo de saqueador (con animaciones)
  - explorador.glb                    -> Modelo de explorador (con animaciones)

[models/props/]
  - cofre_tesoro.glb                  -> Cofre / alijo de saqueadores
  - fogata_campamento.glb             -> Hoguera y caldero del campamento

[images/textures/crypt/]
  - piedra_suelo.jpg (.png)           -> Textura opcional para las losas de la cripta
  - piedra_muros.jpg (.png)           -> Textura opcional para muros y pilares
  - madera_cajas.jpg (.png)           -> Textura opcional para cajas y mobiliario
