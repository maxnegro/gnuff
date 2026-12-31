<?php

namespace App\Models;

use Database\Factories\ProductFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Validation\ValidationException;

class Product extends Model
{
    /** @use HasFactory<ProductFactory> */
    use HasFactory;

    /**
     * Formato ammesso per i barcode in ingresso: finiscono anche nei percorsi dei file.
     */
    public const string BARCODE_PATTERN = '[A-Za-z0-9_-]{1,64}';

    protected $fillable = ['barcode', 'name', 'image_url'];

    /**
     * Validator instance for validation errors.
     *
     * @var \Illuminate\Contracts\Validation\Validator|null
     */
    protected $validator;

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'barcode' => 'required|string',
            'name' => 'required|string',
            'image_url' => [
                'nullable',
                'string',
                function ($attribute, $value, $fail) {
                    if ($value === null || $value === '') {
                        return;
                    }

                    if (str_starts_with($value, '/storage/')) {
                        return;
                    }

                    if (filter_var($value, FILTER_VALIDATE_URL)) {
                        return;
                    }

                    $fail('The '.$attribute.' field must be a valid URL or a local /storage path.');
                },
            ],
        ];
    }

    /**
     * @return HasMany<Rating, $this>
     */
    public function ratings(): HasMany
    {
        return $this->hasMany(Rating::class);
    }

    /**
     * Liste in cui il prodotto è stato valutato.
     *
     * @return BelongsToMany<ProductList, $this>
     */
    public function productLists(): BelongsToMany
    {
        return $this->belongsToMany(ProductList::class, 'ratings');
    }

    public function save(array $options = [])
    {
        if (! $this->validate()) {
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
