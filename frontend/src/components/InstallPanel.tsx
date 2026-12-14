import { kReact } from '../kiki/runtime'
import { promptInstall, useInstall } from '../lib/pwa'
import { useUi } from '../store/ui'

/** Установка KIKI как приложения: кнопка там, где браузер это умеет, и подсказка для iPhone. */
export function InstallPanel() {
  const { canPrompt, installed, ios } = useInstall()
  const toast = useUi((s) => s.toast)

  async function install() {
    if (await promptInstall()) {
      kReact('cheer')
      toast('KIKI установлен')
    }
  }

  return (
    <div className="panel">
      <h2>Приложение</h2>
      {installed ? (
        <p className="hint-text">KIKI уже работает как приложение на этом устройстве.</p>
      ) : canPrompt ? (
        <>
          <p className="hint-text">Установите KIKI на устройство: своя иконка, отдельное окно без адресной строки, уведомления как у обычного приложения.</p>
          <div className="fbtns">
            <button className="btn" onClick={() => void install()}>
              Установить приложение
            </button>
          </div>
        </>
      ) : ios ? (
        <p className="hint-text">На iPhone и iPad: нажмите «Поделиться» в Safari, затем «На экран «Домой»». Уведомления приходят только из установленного приложения.</p>
      ) : (
        <p className="hint-text">Если в адресной строке браузера есть значок установки, нажмите его. В меню браузера это пункт «Установить KIKI» или «Добавить на главный экран».</p>
      )}
    </div>
  )
}
