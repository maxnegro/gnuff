<?php

namespace Tests;

use App\Services\RemoteHostResolver;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        // I test non devono dipendere dal DNS: ogni host risulta pubblico.
        $this->mock(RemoteHostResolver::class)
            ->shouldReceive('resolvePublicIp')
            ->andReturn('93.184.215.14')
            ->byDefault();
    }
}
