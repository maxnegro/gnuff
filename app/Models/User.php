<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Validation\ValidationException;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /**
     * @return HasMany<ProductList, $this>
     */
    public function ownedProductLists(): HasMany
    {
        return $this->hasMany(ProductList::class, 'owner_id');
    }

    /**
     * @return BelongsToMany<ProductList, $this>
     */
    public function sharedProductLists(): BelongsToMany
    {
        return $this->belongsToMany(ProductList::class, 'product_list_user');
    }

    /**
     * Liste a cui l'utente è stato invitato e non ha ancora risposto.
     *
     * @return BelongsToMany<ProductList, $this>
     */
    public function invitedProductLists(): BelongsToMany
    {
        return $this->belongsToMany(ProductList::class, 'product_list_invitations')->withTimestamps();
    }

    /**
     * Liste possedute e condivise, senza duplicati.
     *
     * @return Collection<int, ProductList>
     */
    public function accessibleProductLists(): Collection
    {
        return $this->ownedProductLists->concat($this->sharedProductLists)->unique('id')->values();
    }

    public function canAccessProductList(int $productListId): bool
    {
        return $this->accessibleProductLists()->contains('id', $productListId);
    }

    /**
     * Risolve la lista attiva tra quelle accessibili: sessione, selezione
     * persistita, lista "Default", prima disponibile.
     */
    public function resolveActiveProductList(?int $sessionListId = null): ?ProductList
    {
        $lists = $this->accessibleProductLists();

        return $lists->firstWhere('id', $sessionListId)
            ?? $lists->firstWhere('id', $this->selected_list_id)
            ?? $lists->first(fn (ProductList $list): bool => strtolower($list->name) === 'default')
            ?? $lists->first();
    }

    protected static function boot()
    {
        parent::boot();
        static::creating(function ($model) {
            if (! $model->validate()) {
                throw new ValidationException($model->validator);
            }
        });
        static::created(function ($user) {
            // Crea una lista di default per ogni nuovo utente
            $list = ProductList::create([
                'name' => 'Default',
                'owner_id' => $user->id,
            ]);
            $list->users()->attach($user->id);
        });
    }

    /**
     * Validator instance for validation errors.
     *
     * @var \Illuminate\Contracts\Validation\Validator|null
     */
    protected $validator;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'selected_list_id',
    ];

    /**
     * @return BelongsTo<ProductList, $this>
     */
    public function selectedList(): BelongsTo
    {
        return $this->belongsTo(ProductList::class, 'selected_list_id');
    }

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'name' => 'required|string',
            'email' => 'required|email|unique:users,email',
            'password' => 'required|string|min:8',
        ];
    }

    public function save(array $options = [])
    {
        // Valida solo in creazione
        if (! $this->exists && ! $this->validate()) {
            throw new ValidationException($this->validator);
        }

        return parent::save($options);
    }

    public function validate(): bool
    {
        $this->validator = \Validator::make($this->attributes, $this->rules());

        return ! $this->validator->fails();
    }
}
