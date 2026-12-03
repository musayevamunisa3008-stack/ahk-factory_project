import React from 'react';
import { useDeviceMode } from '../context/DeviceModeContext';
import { Smartphone, Monitor, Sliders } from 'lucide-react';

export const DeviceModeFloatingSwitch = () => {
  const { deviceMode, toggleDeviceMode, openDeviceModal } = useDeviceMode();

  return (
    <div
      className="hide-on-mobile"
      style={{
        position: 'fixed',
        bottom: '24px',
        left: '24px',
        zIndex: 900,
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        padding: '6px 10px',
        backgroundColor: 'var(--bg-card)',
        backdropFilter: 'blur(16px)',
        border: '1px solid var(--border-accent)',
        borderRadius: '999px',
        boxShadow: 'var(--shadow-elevated)'
      }}
    >
      <button
        onClick={toggleDeviceMode}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          background: 'transparent',
          border: 'none',
          color: 'var(--text-primary)',
          cursor: 'pointer',
          padding: '6px 12px',
          borderRadius: '999px',
          fontSize: '13px',
          fontWeight: '600'
        }}
        title={`Текущий режим: ${deviceMode === 'mobile' ? 'Мобильный' : 'Десктоп'}. Нажмите для переключения`}
      >
        {deviceMode === 'mobile' ? (
          <>
            <Smartphone size={16} color="var(--wood-light)" />
            <span>Телефон</span>
          </>
        ) : (
          <>
            <Monitor size={16} color="var(--wood-light)" />
            <span>Ноутбук / ПК</span>
          </>
        )}
      </button>

      <span style={{ color: 'var(--border-subtle)', userSelect: 'none' }}>|</span>

      <button
        onClick={openDeviceModal}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'transparent',
          border: 'none',
          color: 'var(--text-muted)',
          cursor: 'pointer',
          padding: '6px',
          borderRadius: '50%'
        }}
        title="Настройки выбора устройства"
      >
        <Sliders size={15} />
      </button>
    </div>
  );
};
