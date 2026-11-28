// Fachada única (equivalente aos "using UnityEngine; using TMPro; ...") para os scripts do jogo.
export {
  Time, World, GameObject, Component, Behaviour, MonoBehaviour, Transform, RectTransform, Screen,
  WaitForSeconds, WaitForSecondsRealtime, Coroutine, Destroy, DontDestroyOnLoad, FindObjectsByType, FindFirstObjectByType, isNull,
} from './core';
export type { IEnumerator } from './core';
export { Vector2, Vector3, Color, Mathf, Random } from './math';
export { Sprite } from './assets';
export { AudioClip, AudioSource, AudioMixer, AudioMixerGroup, AudioListener } from './audio';
export { Camera, SpriteRenderer, Collider2D, BoxCollider2D, Rigidbody2D, RigidbodyType2D } from './components';
export {
  Canvas, CanvasScaler, GraphicRaycaster, CanvasGroup, Graphic, Image, ImageType, TextMeshProUGUI, TMP_Text, Text, TextAnchor,
  FontStyles, Selectable, Button, Slider, ColorBlock, SpriteState, Transition, EventTrigger, EventTriggerEntry, EventTriggerType,
  PointerEventData, HorizontalLayoutGroup, UnityEvent, EventSystem, RectTransformUtility, RenderMode,
} from './ui';
export { Input, KeyCode, Keyboard, Mouse, keyCodeFromUnity, setCursorVisible } from './input';
export { SceneManager, Instantiate, NewGameObject, Prefab, Resources, PlayerPrefs, JsonUtility, registerScript, registerAssetType } from './scene';

/** Application.Quit não tem efeito em builds WebGL da Unity; mantemos o mesmo comportamento. */
export const Application = { Quit() { console.info('[Application] Quit ignorado no navegador.'); } };
