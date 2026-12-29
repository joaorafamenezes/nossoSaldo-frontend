import * as React from 'react';
import { toast } from 'sonner';
import {
  Camera,
  Trash2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Check,
  X,
  AlertCircle,
  Loader2,
  Move,
} from 'lucide-react';
import { useAuthStore } from '../../stores/useAuthStore';
import { useProfilePhotoStore } from '../../stores/useProfilePhotoStore';
import { uploadProfilePhoto, deleteProfilePhoto } from '../../services/api';
import { UserAvatar } from '../../components/common/UserAvatar';
import {
  validateProfilePhotoFile,
  renderCroppedProfilePhoto,
} from '../../lib/profilePhoto';

interface ProfilePhotoSectionProps {
  resetTrigger: string | number | boolean;
}

export function ProfilePhotoSection({ resetTrigger }: ProfilePhotoSectionProps) {
  const { user, token, setUserPhotoState } = useAuthStore();
  const { setUserPhotoBlob, removeUserPhoto } = useProfilePhotoStore();

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const previewImgRef = React.useRef<HTMLImageElement | null>(null);
  const dragStartRef = React.useRef<{ x: number; y: number; startOffsetX: number; startOffsetY: number } | null>(null);

  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [preserveTransparency, setPreserveTransparency] = React.useState(false);
  const [zoom, setZoom] = React.useState(1);
  const [offsetX, setOffsetX] = React.useState(0);
  const [offsetY, setOffsetY] = React.useState(0);

  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [confirmingDelete, setConfirmingDelete] = React.useState(false);

  const isBusy = isSaving || isDeleting;
  const hasPhoto = Boolean(user?.possuiFotoPerfil);

  const discardSelection = React.useCallback(() => {
    setPreviewUrl((prev) => {
      if (prev) {
        try {
          URL.revokeObjectURL(prev);
        } catch {
          // ignore
        }
      }
      return null;
    });
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
    setPreserveTransparency(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  React.useEffect(() => {
    discardSelection();
    setConfirmingDelete(false);
    setErrorMessage(null);
  }, [resetTrigger, discardSelection]);

  React.useEffect(() => {
    return () => {
      if (previewUrl) {
        try {
          URL.revokeObjectURL(previewUrl);
        } catch {
          // ignore
        }
      }
    };
  }, [previewUrl]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    setConfirmingDelete(false);

    const files = e.target.files;
    if (!files || files.length === 0) {
      return;
    }

    const file = files[0];
    const validation = await validateProfilePhotoFile(file);

    if ('error' in validation) {
      setErrorMessage(validation.error);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }

    const objectUrl = URL.createObjectURL(file);

    // Verifica se a imagem é decodificável (rejeita arquivo corrompido)
    try {
      await new Promise<void>((resolve, reject) => {
        const probe = new Image();
        probe.onload = () => resolve();
        probe.onerror = () => reject(new Error('invalid'));
        probe.src = objectUrl;
      });
    } catch {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {
        // ignore
      }
      setErrorMessage('O arquivo está vazio ou é inválido.');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }

    discardSelection();
    setPreviewUrl(objectUrl);
    setPreserveTransparency(validation.detectedMime === 'image/png' || validation.detectedMime === 'image/webp');
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isBusy) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      startOffsetX: offsetX,
      startOffsetY: offsetY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current || isBusy) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffsetX(Math.min(100, Math.max(-100, Math.round(dragStartRef.current.startOffsetX + dx))));
    setOffsetY(Math.min(100, Math.max(-100, Math.round(dragStartRef.current.startOffsetY + dy))));
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
  };

  const handleSavePhoto = async () => {
    if (!token || !user?.id || !previewImgRef.current || isBusy) return;

    setIsSaving(true);
    setErrorMessage(null);

    try {
      const { blob, fileName } = await renderCroppedProfilePhoto(previewImgRef.current, {
        zoom,
        offsetX,
        offsetY,
        preserveTransparency,
      });

      const res = await uploadProfilePhoto(token, blob, fileName);
      const updatedAt = res?.fotoPerfilAtualizadaEm ?? new Date().toISOString();

      setUserPhotoBlob(user.id, blob, updatedAt);
      setUserPhotoState(true, updatedAt);
      discardSelection();
      toast.success('Foto de perfil salva com sucesso!');
    } catch (err: any) {
      const msg = err?.message || 'Não foi possível salvar a foto de perfil. Tente novamente.';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!token || !user?.id || isBusy) return;

    setIsDeleting(true);
    setErrorMessage(null);

    try {
      await deleteProfilePhoto(token);
      removeUserPhoto(user.id);
      setUserPhotoState(false, null);
      setConfirmingDelete(false);
      toast.success('Foto de perfil excluída. A imagem padrão voltou a ser exibida.');
    } catch (err: any) {
      const msg = err?.message || 'Não foi possível excluir a foto de perfil. Tente novamente.';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="relative shrink-0 self-start sm:self-center">
          <UserAvatar
            userId={user?.id}
            nome={user?.nome}
            hasPhoto={hasPhoto}
            photoVersion={user?.fotoPerfilAtualizadaEm}
            isCurrentUser
            className="h-20 w-20 rounded-2xl object-cover ring-2 ring-emerald-500/40"
          />
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <div>
            <h3 className="text-sm font-bold text-zinc-100">Foto de Perfil</h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Formatos aceitos: JPEG/JPG, PNG ou WebP • Tamanho máximo: 5 MB
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            disabled={isBusy}
            aria-label="Selecionar foto de perfil"
            className="sr-only"
          />

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isBusy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-3.5 py-2 text-xs font-semibold text-white transition-colors"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>{hasPhoto ? 'Trocar foto' : 'Adicionar foto'}</span>
            </button>

            {hasPhoto && !confirmingDelete && !previewUrl && (
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null);
                  setConfirmingDelete(true);
                }}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-50 px-3.5 py-2 text-xs font-semibold text-rose-400 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Excluir foto</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mensagem de erro */}
      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 flex items-start gap-2 text-xs text-rose-300"
        >
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Confirmação de exclusão */}
      {confirmingDelete && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-3">
          <p className="text-xs text-amber-200 leading-relaxed">
            Tem certeza que deseja excluir sua foto de perfil? A imagem padrão voltará a ser exibida na sua conta.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleConfirmDelete}
              disabled={isBusy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 px-3.5 py-2 text-xs font-semibold text-white transition-colors"
            >
              {isDeleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              <span>{isDeleting ? 'Excluindo...' : 'Confirmar exclusão'}</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(false)}
              disabled={isBusy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 px-3.5 py-2 text-xs font-semibold text-zinc-300 transition-colors"
            >
              <X className="h-3.5 w-3.5" />
              <span>Cancelar</span>
            </button>
          </div>
        </div>
      )}

      {/* Área de pré-visualização e recorte quadrado */}
      {previewUrl && (
        <div className="rounded-2xl border border-emerald-500/30 bg-zinc-950/80 p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
              <Move className="h-3.5 w-3.5" />
              Pré-visualização e recorte quadrado
            </span>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setOffsetX(0);
                setOffsetY(0);
              }}
              disabled={isBusy}
              className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-200 disabled:opacity-50"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Centralizar</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5">
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="relative h-48 w-48 shrink-0 overflow-hidden rounded-2xl border-2 border-emerald-500/60 bg-zinc-900 cursor-grab active:cursor-grabbing select-none touch-none"
              aria-label="Pré-visualização do recorte da foto de perfil"
            >
              <img
                ref={previewImgRef}
                src={previewUrl}
                alt={`Pré-visualização da foto de perfil de ${user?.nome || 'Usuário'}`}
                draggable={false}
                className="h-full w-full object-cover pointer-events-none"
                style={{
                  transform: `translate(${offsetX * 0.4}%, ${offsetY * 0.4}%) scale(${zoom})`,
                  transformOrigin: 'center center',
                }}
              />
            </div>

            <div className="flex-1 w-full space-y-3">
              <div>
                <div className="flex items-center justify-between text-[11px] text-zinc-300 mb-1">
                  <label htmlFor="profile-photo-zoom" className="font-semibold flex items-center gap-1">
                    <ZoomIn className="h-3.5 w-3.5 text-emerald-400" />
                    Zoom ({zoom.toFixed(1)}x)
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.max(1, Number((z - 0.1).toFixed(1))))}
                      disabled={isBusy}
                      aria-label="Diminuir zoom"
                      className="rounded-lg border border-zinc-700 p-1 text-zinc-300 hover:bg-zinc-800 disabled:opacity-50"
                    >
                      <ZoomOut className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.min(3, Number((z + 0.1).toFixed(1))))}
                      disabled={isBusy}
                      aria-label="Aumentar zoom"
                      className="rounded-lg border border-zinc-700 p-1 text-zinc-300 hover:bg-zinc-800 disabled:opacity-50"
                    >
                      <ZoomIn className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                <input
                  id="profile-photo-zoom"
                  type="range"
                  min={1}
                  max={3}
                  step={0.1}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  disabled={isBusy}
                  className="w-full accent-emerald-500"
                />
              </div>

              <div>
                <label htmlFor="profile-photo-offset-x" className="block text-[11px] font-semibold text-zinc-300 mb-1">
                  Posição horizontal ({offsetX}%)
                </label>
                <input
                  id="profile-photo-offset-x"
                  type="range"
                  min={-100}
                  max={100}
                  step={5}
                  value={offsetX}
                  onChange={(e) => setOffsetX(Number(e.target.value))}
                  disabled={isBusy}
                  className="w-full accent-emerald-500"
                />
              </div>

              <div>
                <label htmlFor="profile-photo-offset-y" className="block text-[11px] font-semibold text-zinc-300 mb-1">
                  Posição vertical ({offsetY}%)
                </label>
                <input
                  id="profile-photo-offset-y"
                  type="range"
                  min={-100}
                  max={100}
                  step={5}
                  value={offsetY}
                  onChange={(e) => setOffsetY(Number(e.target.value))}
                  disabled={isBusy}
                  className="w-full accent-emerald-500"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-800/80">
            <button
              type="button"
              onClick={handleSavePhoto}
              disabled={isBusy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-4 py-2 text-xs font-bold text-white transition-colors"
            >
              {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              <span>{isSaving ? 'Salvando...' : 'Salvar foto'}</span>
            </button>

            <button
              type="button"
              onClick={discardSelection}
              disabled={isBusy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-zinc-300 transition-colors"
            >
              <X className="h-3.5 w-3.5" />
              <span>Cancelar</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
