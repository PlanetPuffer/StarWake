// Ships out of the camera's sight cost next to nothing to draw. Left to itself three places every piece of every ship in
// each frame and then asks of each whether it is in sight; here a ship is asked for once, whole, and one out of sight
// is passed over with all its pieces. What is drawn is just what three would draw: a ship is passed over only where
// three would leave out every piece of it.
import * as THREE from 'three';

const ROUNDING = 1.001; // a ship's reach is taken this much over, far more than the arithmetic can be off
const { updateMatrixWorld } = THREE.Object3D.prototype;
const _sight = new THREE.Frustum(), _view = new THREE.Matrix4(), _ball = new THREE.Sphere();

/** Whether `piece` is placed by code or a matrix of its own, not by its position, turn and scale. */
const placesItself = (piece) => !piece.matrixAutoUpdate || piece.updateMatrixWorld !== updateMatrixWorld;

/**
 * How far from its parent's middle anything of `piece` and what it carries can be drawn as it stands, in its parent's
 * units, whichever way it is turned: read off its place and size, so whatever moves it is counted. Infinity where three
 * would draw it wherever it is, or it cannot be told: one never left out (`frustumCulled` off, as one its shader moves
 * is), one of many instances, one that places itself, a light.
 */
function reachOf(piece) {
  let reach = 0;
  if (piece.isMesh || piece.isLine || piece.isPoints || piece.isSprite) {
    if (!piece.frustumCulled || piece.boundingSphere !== undefined) return Infinity;
    if (piece.isSprite) reach = Math.SQRT1_2; // as three takes a sprite's
    else {
      if (piece.geometry.boundingSphere === null) piece.geometry.computeBoundingSphere();
      reach = piece.geometry.boundingSphere.center.length() + piece.geometry.boundingSphere.radius;
    }
  } else if (piece.isLight) return Infinity;
  if (placesItself(piece)) return Infinity;
  const { x, y, z } = piece.scale;
  return piece.position.length() + Math.max(reach, reachIn(piece)) * Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
}

/** The furthest any piece that shows under `object` reaches from its middle, in its own units. */
function reachIn(object) {
  let reach = 0;
  for (const piece of object.children) if (piece.visible) reach = Math.max(reach, reachOf(piece));
  return reach;
}

/** Whether any of `ship`, placed in the world, can be in sight. */
function inSight(ship) {
  _ball.center.setFromMatrixPosition(ship.matrixWorld);
  _ball.radius = reachIn(ship) * ship.matrixWorld.getMaxScaleOnAxis() * ROUNDING;
  return _sight.intersectsSphere(_ball);
}

/** Object3D.updateMatrixWorld without what is under it: a ship placed, its pieces left until it is seen. */
function placeAlone(force) {
  if (this.matrixAutoUpdate) this.updateMatrix();
  if (!this.matrixWorldNeedsUpdate && !force) return;
  if (this.parent) this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
  else this.matrixWorld.copy(this.matrix);
  this.matrixWorldNeedsUpdate = false;
}

/** Whether `piece` stands where what it is on does, neither moved, turned nor sized: most of a hull's do. Asked every frame, as nothing says when a piece starts to move. */
function atRest({ position: p, quaternion: q, scale: s }) {
  return p.x === 0 && p.y === 0 && p.z === 0 && q.x === 0 && q.y === 0 && q.z === 0 && q.w === 1 && s.x === 1 && s.y === 1 && s.z === 1;
}

/** `piece`, and what it carries, placed for this frame on what stands `on` the world so: as Object3D.updateMatrixWorld, less what is hidden and the sums for a piece at rest. */
function place(piece, on) {
  if (!piece.visible) return;
  if (placesItself(piece)) {
    piece.updateMatrixWorld(true);
    return;
  }
  if (atRest(piece)) piece.matrixWorld.copy(on);
  else {
    piece.updateMatrix();
    piece.matrixWorld.multiplyMatrices(on, piece.matrix);
  }
  for (const child of piece.children) place(child, piece.matrixWorld);
}

/**
 * From now on, whenever `scene` is drawn, those of `ships` (a Map whose values hold a ship's `mesh`) wholly out of the
 * camera's sight are passed over. The choice is made as the drawing starts, with the camera and the size of window it is
 * drawn with, and undone as it ends: a ship's `visible` is as its owner set it at any other time. Its pieces' places in
 * the world (`matrixWorld`) are those of the last frame it was seen in, so work a point out from the ship's own pose.
 * `before(renderer, camera)`, if given, is run first: what a world draws into a picture of its own for this one.
 */
export function passOver(scene, ships, before = null) {
  const passed = [];
  const undo = () => {
    for (const mesh of passed) mesh.visible = true;
    passed.length = 0;
  };
  scene.onBeforeRender = (renderer, _, camera) => {
    before?.(renderer, camera);
    undo(); // of a drawing that failed part way
    _sight.setFromProjectionMatrix(_view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); // as three takes it
    for (const { mesh } of ships.values()) {
      if (mesh.children.length === 0) continue; // only a pose: what draws it is elsewhere
      mesh.updateMatrixWorld = placeAlone; // three has placed a new one whole already, this once
      if (!mesh.visible) continue;
      if (inSight(mesh)) for (const piece of mesh.children) place(piece, mesh.matrixWorld);
      else {
        mesh.visible = false;
        passed.push(mesh);
      }
    }
  };
  scene.onAfterRender = undo;
}
