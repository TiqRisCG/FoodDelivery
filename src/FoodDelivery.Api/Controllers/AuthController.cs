import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiClient } from '../api/client';
import { SERVICE_REGIONS } from '../constants/regions';

interface ManagedUser {
  id: string;
  fullName: string;
  email: string;
  role: string;
  serviceRegion?: string | null;
  isActive: boolean;
  createdAtUtc: string;
}

interface RegistrationSettings {
  allowCustomerRegistration: boolean;
  allowCourierRegistration: boolean;
}

type AdminTab = 'pending' | 'RestaurantOwner' | 'Courier' | 'Customer';

export function AdminDashboardPage() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionId, setActionId] = useState<string | null>(null);

  const [regSettings, setRegSettings] = useState<RegistrationSettings>({
    allowCustomerRegistration: false,
    allowCourierRegistration: false,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'RestaurantOwner' | 'Courier' | 'Customer'>('RestaurantOwner');
  const [newRegion, setNewRegion] = useState<string>(SERVICE_REGIONS[0]);
  const [creating, setCreating] = useState(false);

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [usersRes, settingsRes] = await Promise.all([
        apiClient.get<ManagedUser[]>('/admin/users'),
        apiClient.get<RegistrationSettings>('/Auth/registration-settings').catch(() => ({
          data: { allowCustomerRegistration: false, allowCourierRegistration: false },
        })),
      ]);
      setUsers(usersRes.data ?? []);
      if (settingsRes.data) {
        setRegSettings(settingsRes.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kullanıcı listesi yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleToggleRegistrationSetting = async (key: keyof RegistrationSettings) => {
    const updated: RegistrationSettings = {
      ...regSettings,
      [key]: !regSettings[key],
    };

    setSavingSettings(true);
    setError(null);
    setMessage(null);
    try {
      const res = await apiClient.put<RegistrationSettings>('/Auth/registration-settings', updated);
      setRegSettings(res.data ?? updated);
      const label = key === 'allowCustomerRegistration' ? 'Müşteri kaydı' : 'Kurye kaydı';
      const stateText = updated[key] ? 'AKTİF edildi' : 'PASİFE alındı';
      setMessage(`${label} ${stateText}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kayıt ayarı güncellenemedi.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setMessage(null);

    const needsRegion = newRole === 'Courier' || newRole === 'RestaurantOwner';

    try {
      await apiClient.post('/admin/users', {
        fullName: newFullName,
        email: newEmail,
        password: newPassword,
        role: newRole,
        serviceRegion: needsRegion ? newRegion : null,
      });

      setMessage(`${newFullName} (${translateRole(newRole)}) hesabı başarıyla oluşturuldu.`);
      setNewFullName('');
      setNewEmail('');
      setNewPassword('');
      setShowCreateForm(false);
      setActiveTab(newRole);
      await fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hesap oluşturulamadı.');
    } finally {
      setCreating(false);
    }
  };

  const handleRegionChange = async (user: ManagedUser, serviceRegion: string) => {
    setActionId(user.id);
    setError(null);
    setMessage(null);
    try {
      await apiClient.put(`/admin/users/${user.id}/region`, {
        serviceRegion: serviceRegion || null,
      });
      setMessage(`${user.fullName} bölgesi "${serviceRegion || 'Tanımsız'}" olarak güncellendi.`);
      await fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bölge güncellenemedi.');
    } finally {
      setActionId(null);
    }
  };

  const handleApprove = async (user: ManagedUser) => {
    setActionId(user.id);
    setError(null);
    setMessage(null);
    try {
      await apiClient.put(`/admin/users/${user.id}/approve`);
      setMessage(`${user.fullName} (${translateRole(user.role)}) hesabı onaylandı.`);
      await fetchUsers();
    } catch (err) {
      setError(err instanceof Error ?
cd C:\Projects\FoodDelivery

@'
using FoodDelivery.Api.Services;
using FoodDelivery.Application.Features.Identity.Login;
using FoodDelivery.Application.Features.Identity.RefreshToken;
using FoodDelivery.Application.Features.Identity.Register;
using FoodDelivery.Contracts.Identity;
using FoodDelivery.Domain.Enums;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace FoodDelivery.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController(ISender sender) : ControllerBase
{
    [AllowAnonymous]
    [HttpGet("registration-settings")]
    public IActionResult GetRegistrationSettings()
    {
        return Ok(RegistrationSettingsStore.Get());
    }

    [Authorize(Roles = UserRoleNames.Admin)]
    [HttpPut("registration-settings")]
    public IActionResult UpdateRegistrationSettings([FromBody] RegistrationSettingsDto request)
    {
        var updated = RegistrationSettingsStore.Save(request);
        return Ok(updated);
    }

    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request, CancellationToken cancellationToken)
    {
        var settings = RegistrationSettingsStore.Get();
        var requestedRole = string.IsNullOrWhiteSpace(request.Role) ? UserRoleNames.Customer : request.Role.Trim();

        if (requestedRole == UserRoleNames.Customer && !settings.AllowCustomerRegistration)
        {
            return BadRequest(new { error = "Müşteri kaydı şu anda yönetici tarafından kapatılmıştır." });
        }

        if (requestedRole == UserRoleNames.Courier && !settings.AllowCourierRegistration)
        {
            return BadRequest(new { error = "Genel kurye kaydı şu anda kapalıdır. Kurye hesapları yalnızca restoran sahipleri tarafından oluşturulabilir." });
        }

        var result = await sender.Send(
            new RegisterCommand(request.FullName, request.Email, request.Password, request.Role),
            cancellationToken);

        return result.IsSuccess ? Ok(result.Data) : BadRequest(new { error = result.Error });
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginRequest request, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new LoginCommand(request.Email, request.Password), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : Unauthorized(new { error = result.Error });
    }

    [HttpPost("refresh")]
    public async Task<IActionResult> Refresh([FromBody] RefreshTokenRequest request, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new RefreshTokenCommand(request.RefreshToken), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : Unauthorized(new { error = result.Error });
    }

    [Authorize]
    [HttpGet("me")]
    public IActionResult GetCurrentUser()
    {
        return Ok(new
        {
            UserId = User.FindFirstValue(ClaimTypes.NameIdentifier),
            FullName = User.FindFirstValue(ClaimTypes.Name),
            Email = User.FindFirstValue(ClaimTypes.Email),
            Role = User.FindFirstValue(ClaimTypes.Role)
        });
    }
}
