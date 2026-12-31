<?php

namespace App\Models;

use Database\Factories\ProductListFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class ProductList extends Model
{
    /** @use HasFactory<ProductListFactory> */
    use HasFactory;

    protected $fillable = [
        'name',
        'owner_id',
    ];

    /**
     * @return BelongsTo<User, $this>
     */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    /**
     * @return BelongsToMany<User, $this>
     */
    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'product_list_user');
    }

    /**
     * Dice se, oltre all'utente indicato, altri hanno accesso alla lista.
     */
    public function isSharedWithOthers(User $user): bool
    {
        return $this->owner_id !== $user->id || $this->users()->whereKeyNot($user->id)->exists();
    }

    /**
     * Utenti invitati che non hanno ancora risposto: non hanno accesso alla lista.
     *
     * @return BelongsToMany<User, $this>
     */
    public function invitedUsers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'product_list_invitations')->withTimestamps();
    }

    /**
     * Prodotti valutati nella lista.
     *
     * @return BelongsToMany<Product, $this>
     */
    public function products(): BelongsToMany
    {
        return $this->belongsToMany(Product::class, 'ratings');
    }
}
