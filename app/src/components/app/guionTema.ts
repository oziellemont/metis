export const CLAVE_TEMA = "metis-modo";
/** Se ejecuta antes de pintar la página para que el modo nocturno no parpadee en blanco al abrir. */
export const GUION_TEMA = `try{if(localStorage.getItem("${CLAVE_TEMA}")==="noche")document.documentElement.dataset.noche=""}catch(e){}`;
