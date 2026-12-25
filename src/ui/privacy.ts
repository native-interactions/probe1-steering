import './back';
import { pictureSwitch } from './pictures';

document.querySelector('#pictures')!.replaceWith(pictureSwitch('./').el);
